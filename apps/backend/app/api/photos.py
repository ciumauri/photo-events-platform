from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Response, Query

from app.core.config import settings
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import and_
from uuid import UUID
from decimal import Decimal
from typing import Optional
import io
import os
import zipfile

from app.core.database import get_db
from app.services.photo_service import PhotoService
from app.services.storage_service import StorageService
from app.schemas.photo import (
    PhotoListResponse,
    PhotoResponse,
    PhotoUploadResponse,
    PurchasedPhotoItem,
    RequeuePhotosResponse,
    DownloadZipBody,
    ShareDownloadLinkBody,
    ShareDownloadLinkResponse,
    ShareDownloadManifestPhoto,
    ShareDownloadManifestResponse,
)
from app.schemas.album import AlbumResponse
from app.api.dependencies import get_current_user, require_role, OptionalUser
from app.core.auth import create_share_download_token, decode_token
from app.models.user import User, UserPlan
from app.models.photo import Photo, PhotoProcessingStatus
from app.models.order import OrderItem, Order, OrderStatus
from app.models.album import Album
from app.services.album_service import AlbumService
from app.services.album_permission_service import AlbumPermissionService
from app.repositories.album_repository import _photographer_slug, album_effective_public_original_download
from app.repositories.photo_repository import DuplicatePhotoError

router = APIRouter(prefix="/api/photos", tags=["photos"])


def _valid_http_url(url: str | None) -> str | None:
    if url and url.startswith("http"):
        return url
    return None


def _derivative_http_url(storage: StorageService, path: str | None) -> str | None:
    if not path:
        return None
    return _valid_http_url(storage.get_derivative_url(path, expiration=3600))


def _upload_preview_urls(photo: Photo, storage: StorageService) -> tuple[str | None, str | None]:
    """URLs de preview para resposta imediata após upload síncrono."""
    original_url = _derivative_http_url(storage, photo.original_path)
    watermark_url = _derivative_http_url(storage, photo.watermark_path)
    thumbnail_url = _derivative_http_url(
        storage, photo.thumbnail_path or photo.watermark_path or photo.original_path
    )
    watermark_url = watermark_url or original_url
    thumbnail_url = thumbnail_url or watermark_url or original_url
    return watermark_url, thumbnail_url


def _photo_to_response(photo: Photo, storage: StorageService) -> PhotoResponse:
    """Monta PhotoResponse com URLs de preview (públicas se CDN configurado, senão presigned)."""
    original_url = _derivative_http_url(storage, photo.original_path)
    watermark_url = _derivative_http_url(storage, photo.watermark_path)
    thumbnail_path = photo.thumbnail_path or photo.watermark_path or photo.original_path
    thumbnail_url = _derivative_http_url(storage, thumbnail_path)

    watermark_url = watermark_url or original_url
    thumbnail_url = thumbnail_url or watermark_url or original_url

    return PhotoResponse(
        id=photo.id,
        album_id=photo.album_id,
        original_path=photo.original_path,
        watermark_path=photo.watermark_path,
        thumbnail_path=photo.thumbnail_path,
        watermark_url=watermark_url,
        thumbnail_url=thumbnail_url,
        ai_processed=photo.ai_processed or False,
        processing_status=getattr(photo, "processing_status", PhotoProcessingStatus.READY.value),
        processing_error=getattr(photo, "processing_error", None),
        celery_task_id=getattr(photo, "celery_task_id", None),
        created_at=photo.created_at,
    )


def _photo_paths_ready(photo: Photo) -> bool:
    st = getattr(photo, "processing_status", None) or PhotoProcessingStatus.READY.value
    return st == PhotoProcessingStatus.READY.value and bool(photo.watermark_path)


@router.post("/upload/{album_id}", response_model=PhotoUploadResponse)
async def upload_photo(
    album_id: UUID,
    response: Response,
    file: UploadFile = File(...),
    treat_with_ai: str = "false",
    ai_style: str = "enhance",
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["PHOTOGRAPHER", "ADMIN"])),
):
    """
    Faz upload de uma foto para um álbum.
    Apenas fotógrafos podem fazer upload.

    Com `CELERY_BROKER_URL` definido, o upload é enfileirado (HTTP 202): use GET na foto para acompanhar `processing_status`.

    Query Parameters:
    - treat_with_ai: Se "true", processa com IA antes de salvar.
    - ai_style: Estilo do tratamento - "enhance" (melhorar), "grayscale" (P&B), "sepia".
    """
    import logging
    logger = logging.getLogger(__name__)

    treat_with_ai_bool = treat_with_ai.lower() == "true"
    logger.info("Upload: treat_with_ai=%s, ai_style=%s, user=%s", treat_with_ai_bool, ai_style, current_user.email)

    # Upload com IA: apenas planos pagos (PRO ou superior)
    if treat_with_ai_bool and current_user.plan == UserPlan.FREE:
        raise HTTPException(
            status_code=403,
            detail="Recursos de IA (tratamento na upload) são exclusivos para planos pagos. Faça upgrade para PRO ou superior.",
        )

    # Validar tipo de arquivo
    if not file.content_type or not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="Arquivo deve ser uma imagem")

    try:
        # Ler conteúdo do arquivo
        file_content = await file.read()

        service = PhotoService(db)
        storage = StorageService()
        is_admin = current_user.role.value == "ADMIN"

        if settings.celery_configured:
            photo, task_id = service.enqueue_upload_photo(
                album_id=album_id,
                file_content=file_content,
                filename=file.filename or "photo.jpg",
                photographer_id=current_user.id,
                treat_with_ai=treat_with_ai_bool,
                ai_style=ai_style or "enhance",
                is_admin=is_admin,
            )
            response.status_code = 202
            return PhotoUploadResponse(
                id=photo.id,
                album_id=photo.album_id,
                watermark_url=None,
                ai_processed=False,
                created_at=photo.created_at,
                processing_status=photo.processing_status,
                celery_task_id=task_id,
            )

        photo = service.upload_photo(
            album_id=album_id,
            file_content=file_content,
            filename=file.filename or "photo.jpg",
            photographer_id=current_user.id,
            treat_with_ai=treat_with_ai_bool,
            ai_style=ai_style or "enhance",
            is_admin=is_admin,
        )

        watermark_url, thumbnail_url = _upload_preview_urls(photo, storage)

        response.status_code = 201
        return PhotoUploadResponse(
            id=photo.id,
            album_id=photo.album_id,
            watermark_url=watermark_url,
            thumbnail_url=thumbnail_url,
            ai_processed=photo.ai_processed or False,
            created_at=photo.created_at,
            processing_status=getattr(photo, "processing_status", PhotoProcessingStatus.READY.value),
            celery_task_id=None,
        )

    except DuplicatePhotoError as e:
        raise HTTPException(status_code=409, detail=str(e)) from e
    except ValueError as e:
        msg = str(e)
        code = 403 if "permissão" in msg.lower() else 400
        raise HTTPException(status_code=code, detail=msg)
    except PermissionError as e:
        raise HTTPException(status_code=403, detail=str(e))
    except Exception as e:
        import traceback

        error_detail = str(e)
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Erro ao fazer upload: {error_detail}")


@router.get("/album/{album_id}", response_model=PhotoListResponse)
def list_photos_by_album(
    album_id: UUID,
    page: int = 1,
    page_size: int = 35,
    ids: str | None = None,
    db: Session = Depends(get_db),
    current_user: User | None = Depends(OptionalUser),
):
    """
    Lista fotos de um álbum (paginado).

    - **page** / **page_size**: paginação (page_size máx. 100, padrão 35).
    - **ids**: UUIDs separados por vírgula — devolve só essas fotos do álbum (sem paginar).
    """
    permissions = AlbumPermissionService(db)
    if not permissions.can_view_album(
        current_user.id if current_user else None,
        album_id,
        user_role=current_user.role if current_user else None,
    ):
        raise HTTPException(status_code=404, detail="Álbum não encontrado")

    service = PhotoService(db)
    storage = StorageService()

    if ids:
        raw_ids = [s.strip() for s in ids.split(",") if s.strip()]
        try:
            photo_ids = [UUID(s) for s in raw_ids[:100]]
        except ValueError as e:
            raise HTTPException(status_code=400, detail="ids inválidos") from e
        photos = service.list_photos_by_album_ids(album_id, photo_ids)
        items = [_photo_to_response(photo, storage) for photo in photos]
        total = len(items)
        return PhotoListResponse(
            items=items,
            total=total,
            page=1,
            page_size=total,
            has_more=False,
        )

    photos, total = service.list_photos_by_album_paginated(
        album_id, page=page, page_size=page_size
    )
    page = max(1, page)
    page_size = max(1, min(100, page_size))
    items = [_photo_to_response(photo, storage) for photo in photos]
    has_more = page * page_size < total
    return PhotoListResponse(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        has_more=has_more,
    )


@router.post("/album/{album_id}/requeue-pending", response_model=RequeuePhotosResponse)
def requeue_pending_album_photos(
    album_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["PHOTOGRAPHER", "ADMIN"])),
):
    """
    Re-enfileira fotos presas em `pending`/`processing`/`failed` (worker Celery parado ou tarefa perdida).
    Dono do álbum ou admin.
    """
    permissions = AlbumPermissionService(db)
    if not permissions.can_upload(
        current_user.id,
        album_id,
        is_admin=current_user.role.value == "ADMIN",
    ):
        raise HTTPException(status_code=403, detail="Sem permissão para reprocessar fotos neste álbum")

    service = PhotoService(db)
    try:
        result = service.requeue_stuck_photos_for_album(album_id)
    except RuntimeError as e:
        raise HTTPException(status_code=503, detail=str(e)) from e

    return RequeuePhotosResponse(**result)


@router.get("/purchased", response_model=list[PurchasedPhotoItem])
def list_purchased_photos(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Lista fotos compradas pelo utilizador autenticado (pedidos PAID).
    Usado em Minhas Fotos.
    """
    storage = StorageService()
    album_service = AlbumService(db)

    rows = (
        db.query(Photo, Album)
        .join(OrderItem, OrderItem.photo_id == Photo.id)
        .join(Order, Order.id == OrderItem.order_id)
        .join(Album, Album.id == Photo.album_id)
        .options(joinedload(Album.photographer))
        .filter(Order.user_id == current_user.id, Order.status == OrderStatus.PAID)
        .order_by(Order.created_at.desc())
        .all()
    )

    seen: set[UUID] = set()
    out: list[PurchasedPhotoItem] = []
    for photo, album in rows:
        if photo.id in seen:
            continue
        seen.add(photo.id)
        photo_resp = _photo_to_response(photo, storage)
        slug = _photographer_slug(album.photographer)
        album_dict = album_service.build_album_response_dict(album, storage, slug)
        album_resp = AlbumResponse(**album_dict)
        out.append(PurchasedPhotoItem(photo=photo_resp, album=album_resp))
    return out


def _photo_download_allowed_for_buyer(
    db: Session,
    photo_id: UUID,
    photo: Photo,
    album: Album,
    purchaser_id: Optional[UUID],
) -> bool:
    """Quem pode descarregar original: grátis/0€ para todos; caso contrário comprador PAID."""
    if album_effective_public_original_download(db, album):
        return True
    if purchaser_id:
        purchased = (
            db.query(OrderItem)
            .join(Order)
            .filter(
                and_(
                    OrderItem.photo_id == photo_id,
                    Order.user_id == purchaser_id,
                    Order.status == OrderStatus.PAID,
                )
            )
            .first()
        )
        if purchased:
            return True
    return False


def _photo_download_allowed(
    db: Session,
    photo_id: UUID,
    photo: Photo,
    album: Album,
    current_user: Optional[User],
) -> bool:
    """Mesma regra que GET /photos/{id}/download (sem verificar paths ready)."""
    pid = current_user.id if current_user else None
    return _photo_download_allowed_for_buyer(db, photo_id, photo, album, pid)


def _build_photos_zip_bytes(
    db: Session,
    unique_ids: list[UUID],
    purchaser_id: Optional[UUID],
) -> bytes:
    """Monta ZIP em memória; `purchaser_id` é o comprador (ou None só para regras públicas grátis)."""
    from app.repositories.album_repository import AlbumRepository

    service = PhotoService(db)
    storage = StorageService()
    album_repo = AlbumRepository(db)

    buf = io.BytesIO()
    try:
        with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as zf:
            for pid in unique_ids:
                photo = service.get_photo(pid)
                if not photo:
                    raise HTTPException(status_code=404, detail=f"Foto não encontrada: {pid}")
                album = album_repo.get_by_id(photo.album_id)
                if not album:
                    raise HTTPException(status_code=404, detail="Álbum não encontrado")

                if not _photo_download_allowed_for_buyer(db, pid, photo, album, purchaser_id):
                    raise HTTPException(
                        status_code=403,
                        detail=f"Sem permissão para incluir a foto {pid} no ZIP.",
                    )
                if not _photo_paths_ready(photo):
                    raise HTTPException(
                        status_code=409,
                        detail=f"Foto {pid} ainda em processamento. Aguarde até estar pronta.",
                    )
                if not photo.original_path:
                    raise HTTPException(status_code=500, detail=f"Original em falta para {pid}")

                try:
                    raw = storage.download_file(photo.original_path)
                except FileNotFoundError:
                    raise HTTPException(status_code=404, detail=f"Arquivo não encontrado no storage: {pid}")

                ext = os.path.splitext(photo.original_path or "")[1].lower() or ".jpg"
                if ext not in (".jpg", ".jpeg", ".png", ".webp", ".gif"):
                    ext = ".jpg"
                arcname = f"foto-{photo.id}{ext}"
                zf.writestr(arcname, raw)
    except HTTPException:
        raise
    except zipfile.BadZipFile as e:
        raise HTTPException(status_code=500, detail=f"Erro ao criar ZIP: {e}") from e
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Erro ao montar ZIP: {str(e)}") from e

    return buf.getvalue()


@router.post("/download-zip")
def download_photos_zip(
    body: DownloadZipBody,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(OptionalUser),
):
    """
    Descarrega várias fotos originais num único ficheiro ZIP (uma resposta HTTP).
    Evita bloqueios do browser a múltiplos cliques programáticos em sequência.
    """
    unique_ids: list[UUID] = list(dict.fromkeys(body.photo_ids))
    if len(unique_ids) > 100:
        raise HTTPException(status_code=400, detail="Máximo de 100 fotos por ZIP.")

    purchaser_id = current_user.id if current_user else None
    data = _build_photos_zip_bytes(db, unique_ids, purchaser_id)
    return Response(
        content=data,
        media_type="application/zip",
        headers={
            "Content-Disposition": 'attachment; filename="registraae-fotos.zip"',
            "Content-Length": str(len(data)),
        },
    )


@router.post("/share-download-link", response_model=ShareDownloadLinkResponse)
def create_share_download_link(
    body: ShareDownloadLinkBody,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Gera um JWT de curta duração para terceiros descarregarem as fotos indicadas
    sem login (manifesto com URLs ou ZIP legado), desde que o utilizador autenticado tenha
    direito a descarregar cada foto (ex.: comprou com pedido PAID ou álbum grátis).
    """
    max_photos = settings.share_download_max_photos
    unique_ids: list[UUID] = list(dict.fromkeys(body.photo_ids))
    if len(unique_ids) > max_photos:
        raise HTTPException(
            status_code=400,
            detail=f"Máximo de {max_photos} fotos por link de partilha.",
        )

    default_h = settings.share_download_default_hours
    max_h = settings.share_download_max_hours
    ttl = body.ttl_hours if body.ttl_hours is not None else default_h
    ttl = max(1, min(ttl, max_h))

    service = PhotoService(db)
    from app.repositories.album_repository import AlbumRepository

    album_repo = AlbumRepository(db)
    for pid in unique_ids:
        photo = service.get_photo(pid)
        if not photo:
            raise HTTPException(status_code=404, detail=f"Foto não encontrada: {pid}")
        album = album_repo.get_by_id(photo.album_id)
        if not album:
            raise HTTPException(status_code=404, detail="Álbum não encontrado")
        if not _photo_download_allowed(db, pid, photo, album, current_user):
            raise HTTPException(
                status_code=403,
                detail=f"Sem permissão para partilhar a descarga da foto {pid}.",
            )

    token, expires_at = create_share_download_token(current_user.id, unique_ids, ttl)
    return ShareDownloadLinkResponse(token=token, expires_at=expires_at)


@router.get("/share-download")
def download_shared_photos_zip(
    token: str = Query(..., min_length=20),
    db: Session = Depends(get_db),
):
    """Descarrega ZIP usando JWT emitido por POST /share-download-link (sem autenticação). Legado."""
    buyer_id, unique_ids = _decode_share_download_token(token)

    data = _build_photos_zip_bytes(db, unique_ids, buyer_id)
    return Response(
        content=data,
        media_type="application/zip",
        headers={
            "Content-Disposition": 'attachment; filename="registraae-fotos-partilha.zip"',
            "Content-Length": str(len(data)),
        },
    )


def _decode_share_download_token(token: str) -> tuple[UUID, list[UUID]]:
    """Valida JWT de partilha; devolve (buyer_id, lista de photo_ids) ou levanta HTTPException."""
    payload = decode_token(token)
    if not payload or payload.get("type") != "share_download":
        raise HTTPException(status_code=403, detail="Link inválido ou expirado.")

    sub = payload.get("sub")
    pids_raw = payload.get("pids")
    if not sub or not isinstance(pids_raw, list):
        raise HTTPException(status_code=403, detail="Link inválido ou expirado.")

    try:
        buyer_id = UUID(str(sub))
    except (ValueError, TypeError):
        raise HTTPException(status_code=403, detail="Link inválido ou expirado.")

    unique_ids: list[UUID] = []
    for x in pids_raw:
        try:
            unique_ids.append(UUID(str(x)))
        except (ValueError, TypeError):
            raise HTTPException(status_code=403, detail="Link inválido ou expirado.")

    if not unique_ids:
        raise HTTPException(status_code=400, detail="Nenhuma foto no link.")
    return buyer_id, unique_ids


@router.get("/share-download-manifest", response_model=ShareDownloadManifestResponse)
def share_download_manifest(
    token: str = Query(..., min_length=20),
    db: Session = Depends(get_db),
):
    """
    Lista URLs pré-assinadas (Content-Disposition: attachment) para cada foto do token de partilha.
    Permite ao frontend gravar imagens na galeria (iOS/Android) sem um único ZIP.
    """
    buyer_id, unique_ids = _decode_share_download_token(token)

    service = PhotoService(db)
    storage = StorageService()
    from app.repositories.album_repository import AlbumRepository

    album_repo = AlbumRepository(db)
    out: list[ShareDownloadManifestPhoto] = []

    for pid in unique_ids:
        photo = service.get_photo(pid)
        if not photo:
            raise HTTPException(status_code=404, detail=f"Foto não encontrada: {pid}")
        album = album_repo.get_by_id(photo.album_id)
        if not album:
            raise HTTPException(status_code=404, detail="Álbum não encontrado")
        if not _photo_download_allowed_for_buyer(db, pid, photo, album, buyer_id):
            raise HTTPException(
                status_code=403,
                detail=f"Sem permissão para a foto {pid} neste link.",
            )
        if not _photo_paths_ready(photo):
            raise HTTPException(
                status_code=409,
                detail=f"Foto {pid} ainda em processamento. Tente mais tarde.",
            )
        if not photo.original_path:
            raise HTTPException(status_code=500, detail=f"Original em falta para {pid}")

        ext = os.path.splitext(photo.original_path or "")[1].lower()
        if ext not in (".jpg", ".jpeg", ".png", ".webp", ".gif"):
            ext = ".jpg"
        attachment_name = f"foto-{pid}{ext}"
        download_url = storage.get_presigned_url(
            photo.original_path,
            expiration=3600,
            attachment_filename=attachment_name,
        )
        if not download_url:
            raise HTTPException(status_code=500, detail="Erro ao gerar URL de download")

        out.append(ShareDownloadManifestPhoto(photo_id=pid, download_url=download_url))

    return ShareDownloadManifestResponse(photos=out)


@router.get("/{photo_id}", response_model=PhotoResponse)
def get_photo(
    photo_id: UUID,
    db: Session = Depends(get_db),
):
    """Obtém uma foto por ID"""
    service = PhotoService(db)
    storage = StorageService()
    photo = service.get_photo(photo_id)
    if not photo:
        raise HTTPException(status_code=404, detail="Foto não encontrada")

    return _photo_to_response(photo, storage)


@router.get("/{photo_id}/image")
def get_photo_original_image(
    photo_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["PHOTOGRAPHER", "ADMIN"])),
):
    """
    Retorna os bytes da foto original (sem marca d'água) para uso no editor de imagem.
    Apenas o fotógrafo dono do álbum (ou admin) pode acessar.
    Evita CORS ao carregar a imagem pelo backend em vez de URL pré-assinada do S3.
    """
    service = PhotoService(db)
    storage = StorageService()

    photo = service.get_photo(photo_id)
    if not photo:
        raise HTTPException(status_code=404, detail="Foto não encontrada")

    from app.repositories.album_repository import AlbumRepository

    album_repo = AlbumRepository(db)
    album = album_repo.get_by_id(photo.album_id)
    if not album:
        raise HTTPException(status_code=404, detail="Álbum não encontrado")

    # Apenas dono do álbum (fotógrafo) ou admin
    if current_user.role != "ADMIN" and str(album.photographer_id) != str(current_user.id):
        raise HTTPException(
            status_code=403,
            detail="Apenas o fotógrafo dono do álbum pode acessar a imagem original para edição.",
        )

    if not _photo_paths_ready(photo):
        raise HTTPException(
            status_code=409,
            detail="Foto ainda em processamento ou falhou. Tente novamente quando processing_status for ready.",
        )

    try:
        content = storage.download_file(photo.original_path)
    except FileNotFoundError:
        raise HTTPException(status_code=404, detail="Arquivo da foto não encontrado no storage")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Erro ao obter imagem: {str(e)}")

    # Tipo MIME a partir da extensão do path
    ext = os.path.splitext(photo.original_path)[-1].lower()
    media_type = "image/jpeg"
    if ext in (".png",):
        media_type = "image/png"
    elif ext in (".webp",):
        media_type = "image/webp"

    return Response(content=content, media_type=media_type)


@router.get("/{photo_id}/download")
def download_photo(
    photo_id: UUID,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(OptionalUser),
):
    """
    Faz download de uma foto (original sem watermark)

    Permite download se:
    - O álbum (ou o pai, ex. subpasta) permite download gratuito (allow_free_download), OU
    - O preço por foto do álbum é 0.00, OU
    - O usuário comprou a foto (OrderItem com status PAID)
    """
    service = PhotoService(db)
    storage = StorageService()

    # Buscar foto
    photo = service.get_photo(photo_id)
    if not photo:
        raise HTTPException(status_code=404, detail="Foto não encontrada")

    # Buscar álbum
    from app.repositories.album_repository import AlbumRepository

    album_repo = AlbumRepository(db)
    album = album_repo.get_by_id(photo.album_id)
    if not album:
        raise HTTPException(status_code=404, detail="Álbum não encontrado")

    if not _photo_download_allowed(db, photo_id, photo, album, current_user):
        raise HTTPException(
            status_code=403,
            detail="Você não tem permissão para fazer download desta foto. Compre a foto ou verifique se o álbum permite download gratuito.",
        )

    if not _photo_paths_ready(photo):
        raise HTTPException(
            status_code=409,
            detail="Foto ainda em processamento. Aguarde até estar pronta.",
        )

    # Gerar URL pré-assinada para a foto original (sem watermark)
    # Expiração de 1 hora; Content-Disposition attachment ajuda Safari iOS a gravar o ficheiro.
    ext = os.path.splitext(photo.original_path or "")[1].lower()
    if ext not in (".jpg", ".jpeg", ".png", ".webp", ".gif"):
        ext = ".jpg"
    attachment_name = f"foto-{photo_id}{ext}"
    download_url = storage.get_presigned_url(
        photo.original_path,
        expiration=3600,
        attachment_filename=attachment_name,
    )

    if not download_url:
        raise HTTPException(status_code=500, detail="Erro ao gerar URL de download")

    # Retornar URL em JSON (evita CORS bloquear header Location em redirect)
    return {"download_url": download_url}


@router.delete("/{photo_id}", status_code=204)
def delete_photo(
    photo_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["PHOTOGRAPHER", "ADMIN"])),
):
    """Deleta uma foto (apenas fotógrafo dono)"""
    service = PhotoService(db)
    try:
        success = service.delete_photo(photo_id, current_user.id)
        if not success:
            raise HTTPException(status_code=404, detail="Foto não encontrada")
    except ValueError as e:
        raise HTTPException(status_code=403, detail=str(e))
