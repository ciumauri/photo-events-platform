from uuid import UUID

from sqlalchemy import select, func
from sqlalchemy.orm import Session, joinedload

from app.models.album_member import AlbumMember
from app.models.user import User


class AlbumMemberRepository:
    def __init__(self, db: Session):
        self.db = db

    def get_membership(self, album_id: UUID, user_id: UUID) -> AlbumMember | None:
        stmt = (
            select(AlbumMember)
            .options(joinedload(AlbumMember.user))
            .where(
                AlbumMember.album_id == album_id,
                AlbumMember.user_id == user_id,
            )
        )
        return self.db.scalar(stmt)

    def is_member(self, album_id: UUID, user_id: UUID) -> bool:
        return self.get_membership(album_id, user_id) is not None

    def list_by_album(self, album_id: UUID) -> list[AlbumMember]:
        stmt = (
            select(AlbumMember)
            .options(joinedload(AlbumMember.user))
            .where(AlbumMember.album_id == album_id)
            .order_by(AlbumMember.created_at)
        )
        return list(self.db.scalars(stmt).all())

    def list_album_ids_for_user(self, user_id: UUID) -> list[UUID]:
        stmt = select(AlbumMember.album_id).where(AlbumMember.user_id == user_id)
        return list(self.db.scalars(stmt).all())

    def add(self, album_id: UUID, user_id: UUID, invited_by: UUID | None) -> AlbumMember:
        member = AlbumMember(album_id=album_id, user_id=user_id, invited_by=invited_by)
        self.db.add(member)
        self.db.commit()
        self.db.refresh(member)
        return member

    def remove(self, album_id: UUID, user_id: UUID) -> bool:
        member = self.get_membership(album_id, user_id)
        if not member:
            return False
        self.db.delete(member)
        self.db.commit()
        return True

    def get_user_by_email(self, email: str) -> User | None:
        normalized = email.strip().lower()
        stmt = select(User).where(func.lower(User.email) == normalized)
        return self.db.scalar(stmt)
