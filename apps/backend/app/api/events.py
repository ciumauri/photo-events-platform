from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from uuid import UUID

from app.core.database import get_db
from app.services.event_service import EventService
from app.schemas.event import EventCreate, EventUpdate, EventResponse
from app.api.dependencies import get_current_user, require_role
from app.models.user import User

router = APIRouter(prefix="/api/events", tags=["events"])


@router.get("/", response_model=list[EventResponse])
def list_events(skip: int = 0, limit: int = 100, db: Session = Depends(get_db)):
    """Lista todos os eventos"""
    service = EventService(db)
    events = service.list_events(skip=skip, limit=limit)
    return events


@router.post("/", response_model=EventResponse, status_code=201)
def create_event(
    event_data: EventCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["PHOTOGRAPHER", "ADMIN"])),
):
    """Cria um novo evento (apenas para fotógrafos)"""
    service = EventService(db)
    event = service.create_event(event_data, current_user.id)
    return event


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
    return event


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
        return event
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
