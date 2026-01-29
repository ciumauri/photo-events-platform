from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from uuid import UUID

from app.core.database import get_db
from app.services.event_service import EventService
from app.services.auth_service import AuthService
from app.repositories.user_repository import UserRepository
from app.repositories.event_repository import _photographer_slug
from app.schemas.event import EventResponse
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


@router.get("/by-slug/{slug}/events", response_model=list[EventResponse])
def list_photographer_events_by_slug(slug: str, db: Session = Depends(get_db)):
    """Lista os eventos publicados do fotógrafo pelo nick (slug): registraae.com/fotografo."""
    user_repo = UserRepository(db)
    user = user_repo.get_by_slug(slug)
    if not user or user.role != UserRole.PHOTOGRAPHER:
        raise HTTPException(status_code=404, detail="Fotógrafo não encontrado")
    event_service = EventService(db)
    events = event_service.list_events_by_photographer(user.id)
    result = []
    for event in events:
        event_dict = {
            "id": event.id,
            "photographer_id": event.photographer_id,
            "photographer_slug": _photographer_slug(event.photographer),
            "name": event.name,
            "date": event.date,
            "status": event.status,
            "location": event.location,
            "cover_image": event.cover_image,
            "category": event.category,
            "price_per_photo": event.price_per_photo,
            "allow_free_download": event.allow_free_download,
            "allow_progressive_discount": event.allow_progressive_discount,
            "created_at": event.created_at,
            "total_photos": event_service._get_photo_count(event.id),
        }
        result.append(EventResponse(**event_dict))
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


@router.get("/{photographer_id}/events", response_model=list[EventResponse])
def list_photographer_events(
    photographer_id: str,
    db: Session = Depends(get_db),
):
    """Lista os eventos publicados do fotógrafo (álbuns na página personalizada)."""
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

    event_service = EventService(db)
    events = event_service.list_events_by_photographer(photographer_uuid)

    result = []
    for event in events:
        event_dict = {
            "id": event.id,
            "photographer_id": event.photographer_id,
            "name": event.name,
            "date": event.date,
            "status": event.status,
            "location": event.location,
            "cover_image": event.cover_image,
            "category": event.category,
            "price_per_photo": event.price_per_photo,
            "allow_free_download": event.allow_free_download,
            "allow_progressive_discount": event.allow_progressive_discount,
            "created_at": event.created_at,
            "total_photos": event_service._get_photo_count(event.id),
        }
        result.append(EventResponse(**event_dict))
    return result
