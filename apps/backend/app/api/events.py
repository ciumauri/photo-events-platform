from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from uuid import UUID

from app.core.database import get_db
from app.services.event_service import EventService
from app.schemas.event import EventResponse

router = APIRouter(prefix="/api/events", tags=["events"])


@router.get("/", response_model=list[EventResponse])
def list_events(skip: int = 0, limit: int = 100, db: Session = Depends(get_db)):
    """Lista todos os eventos"""
    service = EventService(db)
    events = service.list_events(skip=skip, limit=limit)
    return events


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
