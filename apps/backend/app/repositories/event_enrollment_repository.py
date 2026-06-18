from datetime import datetime, timezone
from uuid import UUID

from sqlalchemy import select, func
from sqlalchemy.orm import Session, joinedload

from app.models.event_enrollment import EventEnrollment, EventEnrollmentStatus
from app.models.event import Event
from app.models.album import AlbumStatus


class EventEnrollmentRepository:
    def __init__(self, db: Session):
        self.db = db

    def get_by_id(self, enrollment_id: UUID) -> EventEnrollment | None:
        stmt = (
            select(EventEnrollment)
            .options(joinedload(EventEnrollment.user))
            .where(EventEnrollment.id == enrollment_id)
        )
        return self.db.scalar(stmt)

    def get_by_event_and_user(self, event_id: UUID, user_id: UUID) -> EventEnrollment | None:
        stmt = select(EventEnrollment).where(
            EventEnrollment.event_id == event_id,
            EventEnrollment.user_id == user_id,
        )
        return self.db.scalar(stmt)

    def list_by_event(
        self, event_id: UUID, *, status: EventEnrollmentStatus | None = None
    ) -> list[EventEnrollment]:
        stmt = (
            select(EventEnrollment)
            .options(joinedload(EventEnrollment.user))
            .where(EventEnrollment.event_id == event_id)
        )
        if status is not None:
            stmt = stmt.where(EventEnrollment.status == status)
        stmt = stmt.order_by(EventEnrollment.created_at.desc())
        return list(self.db.scalars(stmt).all())

    def list_by_user(self, user_id: UUID) -> list[EventEnrollment]:
        stmt = (
            select(EventEnrollment)
            .join(Event, EventEnrollment.event_id == Event.id)
            .options(
                joinedload(EventEnrollment.event).joinedload(Event.organizer),
            )
            .where(EventEnrollment.user_id == user_id)
            .order_by(func.lower(Event.name).asc())
        )
        return list(self.db.scalars(stmt).all())

    def list_open_events(self, skip: int = 0, limit: int = 50) -> list[Event]:
        stmt = (
            select(Event)
            .options(joinedload(Event.organizer))
            .where(Event.deleted_at.is_(None))
            .where(Event.status == AlbumStatus.PUBLISHED)
            .where(Event.accepts_enrollments.is_(True))
            .order_by(func.lower(Event.name).asc())
            .offset(skip)
            .limit(limit)
        )
        return list(self.db.scalars(stmt).all())

    def create(self, event_id: UUID, user_id: UUID) -> EventEnrollment:
        row = EventEnrollment(
            event_id=event_id,
            user_id=user_id,
            status=EventEnrollmentStatus.PENDING,
        )
        self.db.add(row)
        self.db.commit()
        self.db.refresh(row)
        return row

    def update_status(
        self,
        enrollment: EventEnrollment,
        status: EventEnrollmentStatus,
        reviewer_id: UUID,
    ) -> EventEnrollment:
        enrollment.status = status
        enrollment.reviewed_by = reviewer_id
        enrollment.reviewed_at = datetime.now(timezone.utc)
        self.db.commit()
        self.db.refresh(enrollment)
        return enrollment
