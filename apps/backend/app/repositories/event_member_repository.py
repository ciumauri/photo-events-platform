from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.event_member import EventMember
from app.models.user import User


class EventMemberRepository:
    def __init__(self, db: Session):
        self.db = db

    def is_member(self, event_id: UUID, user_id: UUID) -> bool:
        stmt = select(EventMember.id).where(
            EventMember.event_id == event_id,
            EventMember.user_id == user_id,
        )
        return self.db.scalar(stmt) is not None

    def list_by_event(self, event_id: UUID) -> list[EventMember]:
        stmt = (
            select(EventMember)
            .where(EventMember.event_id == event_id)
            .order_by(EventMember.created_at.desc())
        )
        return list(self.db.scalars(stmt).all())

    def list_event_ids_for_user(self, user_id: UUID) -> list[UUID]:
        stmt = select(EventMember.event_id).where(EventMember.user_id == user_id)
        return list(self.db.scalars(stmt).all())

    def add(self, event_id: UUID, user_id: UUID, invited_by: UUID | None) -> EventMember:
        row = EventMember(event_id=event_id, user_id=user_id, invited_by=invited_by)
        self.db.add(row)
        self.db.commit()
        self.db.refresh(row)
        return row

    def remove(self, event_id: UUID, user_id: UUID) -> bool:
        stmt = select(EventMember).where(
            EventMember.event_id == event_id,
            EventMember.user_id == user_id,
        )
        row = self.db.scalar(stmt)
        if not row:
            return False
        self.db.delete(row)
        self.db.commit()
        return True

    def get_user_by_email(self, email: str) -> User | None:
        stmt = select(User).where(User.email == email.strip().lower())
        return self.db.scalar(stmt)
