"""
API para busca por reconhecimento facial
"""

from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from sqlalchemy.orm import Session
from uuid import UUID
from typing import List

from app.core.database import get_db
from app.services.photo_service import PhotoService
from app.services.storage_service import StorageService
from app.schemas.photo import PhotoResponse

# Import opcional do serviço de reconhecimento facial
try:
    from app.services.face_recognition_service import FaceRecognitionService
except ImportError:
    FaceRecognitionService = None

router = APIRouter(prefix="/api/facial-search", tags=["facial-search"])


@router.post("/album/{album_id}", response_model=List[PhotoResponse])
async def search_faces_in_album(
    album_id: UUID,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    tolerance: float = 0.6,
):
    """
    Busca fotos em um álbum usando reconhecimento facial
    
    - **album_id**: ID do álbum
    - **file**: Selfie ou foto de referência para busca
    - **tolerance**: Tolerância para match (0.0-1.0, padrão 0.6)
    
    Retorna lista de fotos que contêm faces similares
    """
    # Verificar se o serviço de reconhecimento facial está disponível
    if FaceRecognitionService is None:
        raise HTTPException(
            status_code=503,
            detail="Serviço de reconhecimento facial não disponível. O módulo face_recognition não está instalado."
        )
    
    # Validar tipo de arquivo
    if not file.content_type or not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="Arquivo deve ser uma imagem")
    
    try:
        # Ler conteúdo da imagem de busca
        query_image_bytes = await file.read()
        
        # Extrair embedding da foto de busca
        if FaceRecognitionService is None:
            raise HTTPException(
                status_code=503,
                detail="Serviço de reconhecimento facial não disponível. O módulo face_recognition não está instalado."
            )
        face_service = FaceRecognitionService()
        query_embedding = face_service.extract_face_embedding(query_image_bytes)
        
        if not query_embedding:
            raise HTTPException(
                status_code=400, 
                detail="Nenhuma face detectada na imagem enviada. Por favor, envie uma foto com seu rosto visível."
            )
        
        # Buscar todas as fotos do álbum
        photo_service = PhotoService(db)
        photos = photo_service.list_photos_by_album(album_id)
        
        if not photos:
            return []
        
        # Extrair embeddings das fotos do álbum
        photo_embeddings = []
        photos_with_embeddings = []
        
        for photo in photos:
            if photo.face_embedding:
                photo_embeddings.append(photo.face_embedding)
                photos_with_embeddings.append(photo)
        
        if not photo_embeddings:
            # Nenhuma foto do álbum tem embedding facial
            return []
        
        # Comparar embedding de busca com embeddings das fotos
        matches = face_service.compare_faces(
            query_embedding=query_embedding,
            photo_embeddings=photo_embeddings,
            tolerance=tolerance
        )
        
        # Filtrar fotos que correspondem
        matching_photos = [
            photo for photo, is_match in zip(photos_with_embeddings, matches) if is_match
        ]
        
        # Gerar URLs pré-assinadas para as fotos
        storage = StorageService()
        result = []
        for photo in matching_photos:
            watermark_url = storage.get_presigned_url(photo.watermark_path, expiration=604800)  # 7 dias
            
            result.append(
                PhotoResponse(
                    id=photo.id,
                    album_id=photo.album_id,
                    original_path=photo.original_path,
                    watermark_path=photo.watermark_path,
                    watermark_url=watermark_url,
                    created_at=photo.created_at,
                )
            )
        
        return result
    
    except HTTPException:
        raise
    except Exception as e:
        import traceback
        traceback.print_exc()
        raise HTTPException(
            status_code=500, 
            detail=f"Erro ao buscar fotos: {str(e)}"
        )
