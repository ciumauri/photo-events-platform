from datetime import datetime, timezone
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.models.album_invitation import AlbumInvitation


class AlbumInvitationRepository:
    def __init__(self, db: Session):
        self.db = db

    def get_by_token(self, token: str) -> AlbumInvitation | None:
        stmt = (
            select(AlbumInvitation)
            .options(joinedload(AlbumInvitation.album))
            .where(AlbumInvitation.token == token)
        )
        return self.db.scalar(stmt)

    def list_pending_by_album(self, album_id: UUID) -> list[AlbumInvitation]:
        now = datetime.now(timezone.utc)
        stmt = (
            select(AlbumInvitation)
            .where(AlbumInvitation.album_id == album_id)
            .where(AlbumInvitation.accepted_at.is_(None))
            .where(AlbumInvitation.expires_at > now)
            .order_by(AlbumInvitation.created_at.desc())
        )
        return list(self.db.scalars(stmt).all())

    def create(
        self,
        *,
        album_id: UUID,
        token: str,
        email: str | None,
        invited_by: UUID,
        expires_at: datetime,
    ) -> AlbumInvitation:
        invitation = AlbumInvitation(
            album_id=album_id,
            token=token,
            email=email.strip().lower() if email else None,
            invited_by=invited_by,
            expires_at=expires_at,
        )
        self.db.add(invitation)
        self.db.commit()
        self.db.refresh(invitation)
        return invitation

    def mark_accepted(self, invitation: AlbumInvitation, user_id: UUID) -> AlbumInvitation:
        invitation.accepted_at = datetime.now(timezone.utc)
        invitation.accepted_by_user_id = user_id
        self.db.commit()
        self.db.refresh(invitation)
        return invitation
