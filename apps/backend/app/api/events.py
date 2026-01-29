from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from uuid import UUID

from app.core.database import get_db
from app.services.event_service import EventService
from app.schemas.event import EventCreate, EventUpdate, EventResponse
from app.api.dependencies import get_current_user, require_role
from app.models.user import User
from app.repositories.event_repository import _photographer_slug

router = APIRouter(prefix="/api/events", tags=["events"])


@router.get("/", response_model=list[EventResponse])
def list_events(skip: int = 0, limit: int = 100, db: Session = Depends(get_db)):
    """Lista todos os eventos"""
    service = EventService(db)
    events = service.list_events(skip=skip, limit=limit)
    # Converter para EventResponse com total_photos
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
            "total_photos": service._get_photo_count(event.id),
        }
        result.append(EventResponse(**event_dict))
    return result


@router.post("/", response_model=EventResponse, status_code=201)
def create_event(
    event_data: EventCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["PHOTOGRAPHER", "ADMIN"])),
):
    """Cria um novo evento (apenas para fotógrafos)"""
    service = EventService(db)
    event = service.create_event(event_data, current_user.id)
    event_dict = {
        "id": event.id,
        "photographer_id": event.photographer_id,
        "photographer_slug": _photographer_slug(current_user),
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
        "total_photos": service._get_photo_count(event.id),
    }
    return EventResponse(**event_dict)


@router.get("/{event_id}", response_model=EventResponse)
def get_event(event_id: str, db: Session = Depends(get_db)):
    """Obtém um evento por ID"""
    # Validar se é um UUID válido
    try:
        event_uuid = UUID(event_id)
    except ValueError:
        raise HTTPException(
            status_code=422, detail=f"ID de evento inválido: '{event_id}'. Esperado formato UUID."
        )

    service = EventService(db)
    event = service.get_event(event_uuid)
    if not event:
        raise HTTPException(status_code=404, detail="Evento não encontrado")
    # Converter para EventResponse com total_photos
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
        "total_photos": service._get_photo_count(event_uuid),
    }
    return EventResponse(**event_dict)


@router.put("/{event_id}", response_model=EventResponse)
def update_event(
    event_id: str,
    event_data: EventUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["PHOTOGRAPHER", "ADMIN"])),
):
    """Atualiza um evento (apenas o fotógrafo dono)"""
    # Validar se é um UUID válido
    try:
        event_uuid = UUID(event_id)
    except ValueError:
        raise HTTPException(
            status_code=422, detail=f"ID de evento inválido: '{event_id}'. Esperado formato UUID."
        )

    service = EventService(db)
    try:
        event = service.update_event(event_uuid, event_data, current_user.id)
        # Resposta explícita para garantir allow_free_download e total_photos na resposta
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
            "total_photos": service._get_photo_count(event_uuid),
        }
        return EventResponse(**event_dict)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
