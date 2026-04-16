from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Response

from app.core.config import settings
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import and_
from uuid import UUID
from decimal import Decimal
from typing import Optional
import os

from app.core.database import get_db
from app.services.photo_service import PhotoService
from app.services.storage_service import StorageService
from app.schemas.photo import PhotoResponse, PhotoUploadResponse, PurchasedPhotoItem
from app.schemas.album import AlbumResponse
from app.api.dependencies import get_current_user, require_role, OptionalUser
from app.models.user import User, UserPlan
from app.models.photo import Photo, PhotoProcessingStatus
from app.models.order import OrderItem, Order, OrderStatus
from app.models.album import Album
from app.services.album_service import AlbumService
from app.repositories.album_repository import _photographer_slug

router = APIRouter(prefix="/api/photos", tags=["photos"])


def _photo_to_response(photo: Photo, storage: StorageService) -> PhotoResponse:
    """Monta PhotoResponse com URLs pré-assinadas (mesma lógica que listagem por álbum)."""
    watermark_url = None
    thumbnail_url = None
    if photo.watermark_path:
        watermark_url = storage.get_presigned_url(photo.watermark_path, expiration=3600)
    thumbnail_path = photo.thumbnail_path or photo.watermark_path
    if thumbnail_path:
        thumbnail_url = storage.get_presigned_url(thumbnail_path, expiration=3600)

    if not watermark_url:
        print(
            f"ERRO: Falha ao gerar URL pré-assinada (watermark) para foto {photo.id}, path: {photo.watermark_path}"
        )
        watermark_url = None
    elif not watermark_url.startswith("http"):
        print(
            f"ERRO: URL pré-assinada inválida (watermark) para foto {photo.id}: {watermark_url}"
        )
        watermark_url = None

    if not thumbnail_url:
        print(
            f"ERRO: Falha ao gerar URL pré-assinada (thumbnail) para foto {photo.id}, path: {thumbnail_path}"
        )
        thumbnail_url = watermark_url
    elif not thumbnail_url.startswith("http"):
        print(
            f"ERRO: URL pré-assinada inválida (thumbnail) para foto {photo.id}: {thumbnail_url}"
        )
        thumbnail_url = (
            watermark_url if watermark_url and watermark_url.startswith("http") else None
        )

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

        if settings.celery_configured:
            photo, task_id = service.enqueue_upload_photo(
                album_id=album_id,
                file_content=file_content,
                filename=file.filename or "photo.jpg",
                photographer_id=current_user.id,
                treat_with_ai=treat_with_ai_bool,
                ai_style=ai_style or "enhance",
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
        )

        watermark_url = None
        if photo.watermark_path:
            watermark_url = storage.get_presigned_url(photo.watermark_path, expiration=3600)

        response.status_code = 201
        return PhotoUploadResponse(
            id=photo.id,
            album_id=photo.album_id,
            watermark_url=watermark_url,
            ai_processed=photo.ai_processed or False,
            created_at=photo.created_at,
            processing_status=getattr(photo, "processing_status", PhotoProcessingStatus.READY.value),
            celery_task_id=None,
        )

    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except PermissionError as e:
        raise HTTPException(status_code=403, detail=str(e))
    except Exception as e:
        import traceback

        error_detail = str(e)
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Erro ao fazer upload: {error_detail}")


@router.get("/album/{album_id}", response_model=list[PhotoResponse])
def list_photos_by_album(
    album_id: UUID,
    db: Session = Depends(get_db),
):
    """Lista todas as fotos de um álbum"""
    service = PhotoService(db)
    storage = StorageService()
    photos = service.list_photos_by_album(album_id)

    return [_photo_to_response(photo, storage) for photo in photos]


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
    - O álbum permite download gratuito (allow_free_download = True), OU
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

    # Verificar se permite download gratuito
    can_download = False

    # 1. Verificar se álbum permite download gratuito
    if album.allow_free_download:
        can_download = True

    # 2. Verificar se preço por foto é 0.00
    elif album.price_per_photo is not None and Decimal(str(album.price_per_photo)) == Decimal(
        "0.00"
    ):
        can_download = True

    # 3. Verificar se usuário comprou a foto (se estiver autenticado)
    elif current_user:
        # Verificar se existe OrderItem com status PAID para esta foto e usuário
        purchased = (
            db.query(OrderItem)
            .join(Order)
            .filter(
                and_(
                    OrderItem.photo_id == photo_id,
                    Order.user_id == current_user.id,
                    Order.status == OrderStatus.PAID,
                )
            )
            .first()
        )

        if purchased:
            can_download = True

    # Se não pode fazer download, retornar erro
    if not can_download:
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
    # Expiração de 1 hora para download
    download_url = storage.get_presigned_url(photo.original_path, expiration=3600)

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
