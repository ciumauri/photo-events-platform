from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from sqlalchemy.orm import Session
from uuid import UUID

from app.core.database import get_db
from app.services.photo_service import PhotoService
from app.services.storage_service import StorageService
from app.schemas.photo import PhotoResponse, PhotoUploadResponse
from app.api.dependencies import get_current_user, require_role
from app.models.user import User

router = APIRouter(prefix="/api/photos", tags=["photos"])


@router.post("/upload/{event_id}", response_model=PhotoUploadResponse, status_code=201)
async def upload_photo(
    event_id: UUID,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["PHOTOGRAPHER", "ADMIN"])),
):
    """
    Faz upload de uma foto para um evento
    Apenas fotógrafos podem fazer upload
    """
    # Validar tipo de arquivo
    if not file.content_type or not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="Arquivo deve ser uma imagem")

    try:
        # Ler conteúdo do arquivo
        file_content = await file.read()

        # Criar serviço e fazer upload
        service = PhotoService(db)
        photo = service.upload_photo(
            event_id=event_id,
            file_content=file_content,
            filename=file.filename or "photo.jpg",
            photographer_id=current_user.id,
        )

        # Extrair atributos diretamente para evitar problemas de serialização
        photo_id = photo.id
        photo_event_id = photo.event_id
        photo_created_at = photo.created_at
        watermark_path = photo.watermark_path

        # Gerar URL pré-assinada para watermark (preview)
        # URLs pré-assinadas são obrigatórias para acesso (Tebi e AWS S3)
        storage = StorageService()
        watermark_url = storage.get_presigned_url(
            watermark_path, expiration=3600
        )  # 1 hora (mais seguro)

        # Criar resposta explicitamente a partir dos atributos para evitar recursão
        # Não usar from_attributes=True diretamente no objeto Photo para evitar
        # carregar relacionamentos que podem causar recursão infinita
        response_data = PhotoUploadResponse(
            id=photo_id,
            event_id=photo_event_id,
            watermark_url=watermark_url,
            created_at=photo_created_at,
        )
        return response_data

    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        import traceback

        error_detail = str(e)
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Erro ao fazer upload: {error_detail}")


@router.get("/event/{event_id}", response_model=list[PhotoResponse])
def list_photos_by_event(
    event_id: UUID,
    db: Session = Depends(get_db),
):
    """Lista todas as fotos de um evento"""
    service = PhotoService(db)
    storage = StorageService()
    photos = service.list_photos_by_event(event_id)

    # Gerar URLs pré-assinadas para as fotos
    # URLs pré-assinadas são obrigatórias para acesso (Tebi e AWS S3)
    result = []
    for photo in photos:
        # URL com marca d'água pesada (para visualização ampliada/preview)
        watermark_url = storage.get_presigned_url(
            photo.watermark_path, expiration=3600
        )  # 1 hora (mais seguro)

        # URL para miniatura degradada com watermark leve (para grid)
        # Se não tiver thumbnail_path, usar watermark_path como fallback (fotos antigas)
        thumbnail_path = photo.thumbnail_path or photo.watermark_path
        thumbnail_url = storage.get_presigned_url(
            thumbnail_path, expiration=3600
        )  # 1 hora (mais seguro)

        # Garantir que sempre temos URLs válidas - usar watermark_url como fallback se thumbnail_url falhar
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
            # Se thumbnail_url falhar, usar watermark_url como fallback
            thumbnail_url = watermark_url
        elif not thumbnail_url.startswith("http"):
            print(
                f"ERRO: URL pré-assinada inválida (thumbnail) para foto {photo.id}: {thumbnail_url}"
            )
            thumbnail_url = (
                watermark_url if watermark_url and watermark_url.startswith("http") else None
            )

        result.append(
            PhotoResponse(
                id=photo.id,
                event_id=photo.event_id,
                original_path=photo.original_path,
                watermark_path=photo.watermark_path,
                thumbnail_path=photo.thumbnail_path,
                watermark_url=watermark_url,
                thumbnail_url=thumbnail_url,
                created_at=photo.created_at,
            )
        )
    return result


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

    # Gerar URLs pré-assinadas (expiração curta para segurança)
    watermark_url = storage.get_presigned_url(photo.watermark_path, expiration=3600)  # 1 hora
    thumbnail_path = photo.thumbnail_path or photo.watermark_path
    thumbnail_url = storage.get_presigned_url(thumbnail_path, expiration=3600)  # 1 hora

    return PhotoResponse(
        id=photo.id,
        event_id=photo.event_id,
        original_path=photo.original_path,
        watermark_path=photo.watermark_path,
        thumbnail_path=photo.thumbnail_path,
        watermark_url=watermark_url,
        thumbnail_url=thumbnail_url,
        created_at=photo.created_at,
    )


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
