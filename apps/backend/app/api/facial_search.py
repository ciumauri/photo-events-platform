"""
API para busca por reconhecimento facial
"""

from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from sqlalchemy.orm import Session
from uuid import UUID

from app.core.database import get_db
from app.core.config import settings
from app.services.photo_service import PhotoService
from app.services.storage_service import StorageService
from app.schemas.facial_search import FacialSearchResponse, FacialSearchPhotoResponse
from app.api.photos import _photo_to_response
from app.repositories.album_repository import AlbumRepository

# Import opcional do serviço de reconhecimento facial
try:
    from app.services.face_recognition_service import FaceRecognitionService
except ImportError:
    FaceRecognitionService = None

router = APIRouter(prefix="/api/facial-search", tags=["facial-search"])

_DEFAULT_TOLERANCE = 0.55


@router.post("/album/{album_id}", response_model=FacialSearchResponse)
async def search_faces_in_album(
    album_id: UUID,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    tolerance: float = _DEFAULT_TOLERANCE,
):
    """
    Busca fotos no álbum raiz e em todas as subpastas usando reconhecimento facial.

    - **album_id**: ID do álbum ou pasta (a busca sempre cobre a árvore inteira)
    - **file**: Selfie ou foto de referência
    - **tolerance**: Tolerância para match (0.0-1.0, padrão 0.55)
    """
    if FaceRecognitionService is None:
        raise HTTPException(
            status_code=503,
            detail="Serviço de reconhecimento facial não disponível. O módulo face_recognition não está instalado.",
        )

    if not file.content_type or not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="Arquivo deve ser uma imagem")

    tolerance = max(0.35, min(0.75, tolerance))

    try:
        query_image_bytes = await file.read()
        face_service = FaceRecognitionService()
        query_embedding = face_service.extract_face_embedding(query_image_bytes)

        if not query_embedding:
            raise HTTPException(
                status_code=400,
                detail="Nenhuma face detectada na imagem enviada. Por favor, envie uma foto com seu rosto visível.",
            )

        photo_service = PhotoService(db)
        search_root_id, photos = photo_service.list_photos_for_facial_search(album_id)
        album_ids = photo_service.get_facial_search_album_ids(album_id)[1]

        if not photos:
            return FacialSearchResponse(
                photos=[],
                total_photos=0,
                indexed_photos=0,
                albums_searched=len(album_ids),
                search_root_album_id=search_root_id,
            )

        photo_embeddings = []
        photos_with_embeddings = []
        for photo in photos:
            if photo.face_embedding:
                photo_embeddings.append(photo.face_embedding)
                photos_with_embeddings.append(photo)

        indexed_count = len(photos_with_embeddings)
        total_count = len(photos)

        if not photo_embeddings:
            if settings.celery_configured and settings.photo_face_embedding_enabled:
                photo_service.schedule_album_face_embeddings(search_root_id, force=True)
            raise HTTPException(
                status_code=503,
                detail=(
                    f"O álbum ainda está sendo indexado para reconhecimento facial "
                    f"({indexed_count} de {total_count} fotos em {len(album_ids)} pasta(s)). "
                    "Aguarde alguns minutos e tente novamente."
                ),
            )

        if indexed_count < total_count and settings.celery_configured:
            photo_service.schedule_album_face_embeddings(search_root_id)

        scores = face_service.compare_faces_scored(
            query_embedding=query_embedding,
            photo_embeddings=photo_embeddings,
            tolerance=tolerance,
        )

        album_repo = AlbumRepository(db)
        folder_names: dict[UUID, str] = {}
        for aid in album_ids:
            row = album_repo.get_by_id(aid)
            if row:
                folder_names[aid] = row.name

        storage = StorageService()
        matches: list[tuple] = []
        for photo, (is_match, distance, confidence) in zip(photos_with_embeddings, scores):
            if is_match:
                matches.append((photo, distance, confidence))

        matches.sort(key=lambda item: item[1])

        result_photos: list[FacialSearchPhotoResponse] = []
        for photo, distance, confidence in matches:
            base = _photo_to_response(photo, storage)
            folder_name = None
            if photo.album_id != search_root_id:
                folder_name = folder_names.get(photo.album_id)
            result_photos.append(
                FacialSearchPhotoResponse(
                    **base.model_dump(),
                    match_confidence=confidence,
                    match_distance=round(distance, 4),
                    folder_name=folder_name,
                )
            )

        return FacialSearchResponse(
            photos=result_photos,
            total_photos=total_count,
            indexed_photos=indexed_count,
            albums_searched=len(album_ids),
            search_root_album_id=search_root_id,
        )

    except HTTPException:
        raise
    except Exception as e:
        import traceback

        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Erro ao buscar fotos: {str(e)}")
