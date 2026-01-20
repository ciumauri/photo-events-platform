from sqlalchemy.orm import Session
from uuid import UUID

from app.repositories.event_repository import EventRepository
from app.schemas.event import EventCreate, EventResponse
from app.models.event import Event


class EventService:
    def __init__(self, db: Session):
        self.repository = EventRepository(db)

    def get_event(self, event_id: UUID) -> Event | None:
        """Obtém um evento por ID"""
        return self.repository.get_by_id(event_id)

    def list_events(self, skip: int = 0, limit: int = 100) -> list[Event]:
        """Lista todos os eventos"""
        return self.repository.get_all(skip=skip, limit=limit)

    def create_event(self, event_data: EventCreate, photographer_id: UUID) -> Event:
        """Cria um novo evento"""
        event = Event(
            photographer_id=photographer_id,
            name=event_data.name,
            date=event_data.date,
            status=event_data.status,
        )
        return self.repository.create(event)
