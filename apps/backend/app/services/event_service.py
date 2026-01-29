from sqlalchemy.orm import Session
from sqlalchemy import select, func
from uuid import UUID

from app.repositories.event_repository import EventRepository
from app.schemas.event import EventCreate, EventUpdate, EventResponse
from app.models.event import Event
from app.models.photo import Photo


class EventService:
    def __init__(self, db: Session):
        self.repository = EventRepository(db)
        self.db = db  # Guardar referência ao db para uso em _get_photo_count

    def get_event(self, event_id: UUID) -> Event | None:
        """Obtém um evento por ID"""
        return self.repository.get_by_id(event_id)
    
    def _get_photo_count(self, event_id: UUID) -> int:
        """Conta o número de fotos de um evento"""
        stmt = select(func.count(Photo.id)).where(Photo.event_id == event_id)
        return self.db.scalar(stmt) or 0

    def list_events(self, skip: int = 0, limit: int = 100) -> list[Event]:
        """Lista todos os eventos"""
        return self.repository.get_all(skip=skip, limit=limit)

    def list_events_by_photographer(self, photographer_id: UUID) -> list[Event]:
        """Lista apenas eventos publicados de um fotógrafo (para página pública)."""
        return self.repository.get_published_by_photographer(photographer_id)

    def create_event(self, event_data: EventCreate, photographer_id: UUID) -> Event:
        """Cria um novo evento"""
        event = Event(
            photographer_id=photographer_id,
            name=event_data.name,
            date=event_data.date,
            status=event_data.status,
            location=event_data.location,
            cover_image=event_data.cover_image,
            category=event_data.category,
            price_per_photo=event_data.price_per_photo,
            allow_free_download=event_data.allow_free_download or False,
            allow_progressive_discount=event_data.allow_progressive_discount or False,
        )
        return self.repository.create(event)

    def update_event(self, event_id: UUID, event_data: EventUpdate, photographer_id: UUID) -> Event:
        """Atualiza um evento"""
        event = self.repository.get_by_id(event_id)
        if not event:
            raise ValueError("Evento não encontrado")

        if event.photographer_id != photographer_id:
            raise ValueError("Evento não pertence ao fotógrafo")

        # Atualizar apenas campos fornecidos
        update_data = event_data.model_dump(exclude_unset=True)
        for field, value in update_data.items():
            setattr(event, field, value)

        return self.repository.update(event)
