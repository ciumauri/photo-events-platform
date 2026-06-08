from uuid import UUID

from sqlalchemy import select, func
from sqlalchemy.orm import Session, joinedload

from app.models.event import Event
from app.models.album import Album, AlbumStatus


class EventRepository:
    def __init__(self, db: Session):
        self.db = db

    def _not_deleted(self, q):
        return q.where(Event.deleted_at.is_(None))

    def get_by_id(self, event_id: UUID) -> Event | None:
        stmt = (
            select(Event)
            .options(joinedload(Event.organizer))
            .where(Event.id == event_id)
        )
        return self.db.scalar(self._not_deleted(stmt))

    def list_by_organizer(self, organizer_id: UUID) -> list[Event]:
        stmt = (
            select(Event)
            .options(joinedload(Event.organizer))
            .where(Event.organizer_id == organizer_id)
        )
        stmt = self._not_deleted(stmt).order_by(Event.start_date.desc())
        return list(self.db.scalars(stmt).all())

    def list_available(self, skip: int = 0, limit: int = 50) -> list[Event]:
        stmt = (
            select(Event)
            .options(joinedload(Event.organizer))
            .where(Event.status == AlbumStatus.PUBLISHED)
            .where(Event.accepts_enrollments.is_(True))
        )
        stmt = self._not_deleted(stmt).order_by(Event.start_date.desc()).offset(skip).limit(limit)
        return list(self.db.scalars(stmt).all())

    def count_albums(self, event_id: UUID) -> int:
        stmt = (
            select(func.count())
            .select_from(Album)
            .where(Album.event_id == event_id)
            .where(Album.parent_album_id.is_(None))
            .where(Album.deleted_at.is_(None))
        )
        return self.db.scalar(stmt) or 0

    def list_albums(self, event_id: UUID) -> list[Album]:
        """Álbuns raiz do evento (parent NULL)."""
        stmt = (
            select(Album)
            .options(joinedload(Album.photographer))
            .where(Album.event_id == event_id)
            .where(Album.parent_album_id.is_(None))
            .where(Album.deleted_at.is_(None))
            .order_by(Album.date.desc())
        )
        return list(self.db.scalars(stmt).all())

    def list_all_albums_in_event(self, event_id: UUID) -> list[Album]:
        """Álbuns e pastas do evento (ex.: São Gonçalo + dia 1)."""
        stmt = (
            select(Album)
            .options(joinedload(Album.photographer))
            .where(Album.event_id == event_id)
            .where(Album.deleted_at.is_(None))
            .order_by(Album.parent_album_id.nullsfirst(), Album.date.desc())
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

    def soft_delete(self, event: Event) -> None:
        from datetime import datetime, timezone

        event.deleted_at = datetime.now(timezone.utc)
        self.db.commit()
