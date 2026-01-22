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
        
        # Gerar URL pública para watermark (preview)
        storage = StorageService()
        watermark_url = storage.get_public_url(watermark_path)
        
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
    photos = service.list_photos_by_event(event_id)
    return photos


@router.get("/{photo_id}", response_model=PhotoResponse)
def get_photo(
    photo_id: UUID,
    db: Session = Depends(get_db),
):
    """Obtém uma foto por ID"""
    service = PhotoService(db)
    photo = service.get_photo(photo_id)
    if not photo:
        raise HTTPException(status_code=404, detail="Foto não encontrada")
    return photo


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
