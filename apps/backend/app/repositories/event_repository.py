from sqlalchemy.orm import Session, joinedload
from sqlalchemy import select
from uuid import UUID
from app.models.event import Event, EventStatus


def _photographer_slug(user) -> str | None:
    """Retorna o slug do fotógrafo (nick na URL); fallback para parte do email antes do @."""
    if not user:
        return None
    return user.slug if getattr(user, "slug", None) else (user.email.split("@")[0] if user.email else None)


class EventRepository:
    def __init__(self, db: Session):
        self.db = db

    def get_by_id(self, event_id: UUID) -> Event | None:
        stmt = select(Event).options(joinedload(Event.photographer)).where(Event.id == event_id)
        return self.db.scalar(stmt)

    def get_all(self, skip: int = 0, limit: int = 100) -> list[Event]:
        stmt = select(Event).options(joinedload(Event.photographer)).offset(skip).limit(limit)
        return list(self.db.scalars(stmt).all())

    def get_by_photographer(self, photographer_id: UUID) -> list[Event]:
        stmt = select(Event).where(Event.photographer_id == photographer_id)
        return list(self.db.scalars(stmt).all())

    def get_published_by_photographer(self, photographer_id: UUID) -> list[Event]:
        """Retorna apenas eventos publicados do fotógrafo (para página pública)."""
        stmt = (
            select(Event)
            .options(joinedload(Event.photographer))
            .where(Event.photographer_id == photographer_id)
            .where(Event.status == EventStatus.PUBLISHED)
        )
        return list(self.db.scalars(stmt).all())

    def create(self, event: Event) -> Event:
        self.db.add(event)
        self.db.commit()
        self.db.refresh(event)
        return event

    def update(self, event: Event) -> Event:
        self.db.commit()
        self.db.refresh(event)
        return event
