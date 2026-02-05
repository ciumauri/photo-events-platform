from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from uuid import UUID

from app.core.database import get_db
from app.services.album_service import AlbumService
from app.services.auth_service import AuthService
from app.services.storage_service import StorageService
from app.repositories.user_repository import UserRepository
from app.repositories.album_repository import _photographer_slug
from app.schemas.album import AlbumResponse

_storage = StorageService()
from app.schemas.photographer import PhotographerPublicProfile
from app.models.user import UserRole

router = APIRouter(prefix="/api/photographers", tags=["photographers"])


@router.get("/by-slug/{slug}", response_model=PhotographerPublicProfile)
def get_photographer_by_slug(slug: str, db: Session = Depends(get_db)):
    """Retorna o perfil público do fotógrafo pelo nick (slug) da URL: registraae.com/fotografo."""
    user_repo = UserRepository(db)
    user = user_repo.get_by_slug(slug)
    if not user or user.role != UserRole.PHOTOGRAPHER:
        raise HTTPException(status_code=404, detail="Fotógrafo não encontrado")
    slug = user.slug or (user.email.split("@")[0].lower() if user.email else "fotografo")
    return PhotographerPublicProfile(id=user.id, email=user.email, slug=slug)


@router.get("/by-slug/{slug}/albums", response_model=list[AlbumResponse])
def list_photographer_albums_by_slug(slug: str, db: Session = Depends(get_db)):
    """Lista os álbuns publicados do fotógrafo pelo nick (slug): registraae.com/fotografo."""
    user_repo = UserRepository(db)
    user = user_repo.get_by_slug(slug)
    if not user or user.role != UserRole.PHOTOGRAPHER:
        raise HTTPException(status_code=404, detail="Fotógrafo não encontrado")
    album_service = AlbumService(db)
    albums = album_service.list_albums_by_photographer(user.id)
    result = []
    for album in albums:
        album_dict = {
            "id": album.id,
            "photographer_id": album.photographer_id,
            "photographer_slug": _photographer_slug(album.photographer),
            "name": album.name,
            "date": album.date,
            "status": album.status,
            "location": album.location,
            "cover_image": album_service.get_resolved_cover_image(album, _storage),
            "category": album.category,
            "price_per_photo": album.price_per_photo,
            "allow_free_download": album.allow_free_download,
            "allow_progressive_discount": album.allow_progressive_discount,
            "created_at": album.created_at,
            "total_photos": album_service._get_photo_count(album.id),
        }
        result.append(AlbumResponse(**album_dict))
    return result


@router.get("/{photographer_id}", response_model=PhotographerPublicProfile)
def get_photographer_profile(
    photographer_id: str,
    db: Session = Depends(get_db),
):
    """Retorna o perfil público do fotógrafo (para a página personalizada)."""
    try:
        photographer_uuid = UUID(photographer_id)
    except ValueError:
        raise HTTPException(
            status_code=422,
            detail=f"ID de fotógrafo inválido: '{photographer_id}'. Esperado formato UUID.",
        )

    auth_service = AuthService(db)
    user = auth_service.get_user_by_id(photographer_uuid)
    if not user or user.role != UserRole.PHOTOGRAPHER:
        raise HTTPException(status_code=404, detail="Fotógrafo não encontrado")
    slug = user.slug or (user.email.split("@")[0].lower() if user.email else "fotografo")
    return PhotographerPublicProfile(id=user.id, email=user.email, slug=slug)


@router.get("/{photographer_id}/albums", response_model=list[AlbumResponse])
def list_photographer_albums(
    photographer_id: str,
    db: Session = Depends(get_db),
):
    """Lista os álbuns publicados do fotógrafo (página personalizada)."""
    try:
        photographer_uuid = UUID(photographer_id)
    except ValueError:
        raise HTTPException(
            status_code=422,
            detail=f"ID de fotógrafo inválido: '{photographer_id}'. Esperado formato UUID.",
        )

    auth_service = AuthService(db)
    user = auth_service.get_user_by_id(photographer_uuid)
    if not user or user.role != UserRole.PHOTOGRAPHER:
        raise HTTPException(status_code=404, detail="Fotógrafo não encontrado")

    album_service = AlbumService(db)
    albums = album_service.list_albums_by_photographer(photographer_uuid)

    result = []
    for album in albums:
        album_dict = {
            "id": album.id,
            "photographer_id": album.photographer_id,
            "photographer_slug": _photographer_slug(album.photographer),
            "name": album.name,
            "date": album.date,
            "status": album.status,
            "location": album.location,
            "cover_image": album_service.get_resolved_cover_image(album, _storage),
            "category": album.category,
            "price_per_photo": album.price_per_photo,
            "allow_free_download": album.allow_free_download,
            "allow_progressive_discount": album.allow_progressive_discount,
            "created_at": album.created_at,
            "total_photos": album_service._get_photo_count(album.id),
        }
        result.append(AlbumResponse(**album_dict))
    return result
