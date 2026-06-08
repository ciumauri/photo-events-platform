from uuid import UUID

from sqlalchemy.orm import Session

from app.models.user import UserRole
from app.repositories.event_member_repository import EventMemberRepository
from app.repositories.event_repository import EventRepository
from app.repositories.album_repository import AlbumRepository


class EventAccessRole:
    OWNER = "owner"
    UPLOAD = "upload"


class EventPermissionService:
    def __init__(self, db: Session):
        self.db = db
        self.events = EventRepository(db)
        self.members = EventMemberRepository(db)
        self.albums = AlbumRepository(db)

    def is_organizer(self, user_id: UUID, event_id: UUID) -> bool:
        event = self.events.get_by_id(event_id)
        return event is not None and event.organizer_id == user_id

    def is_event_member(self, user_id: UUID, event_id: UUID) -> bool:
        return self.members.is_member(event_id, user_id)

    def resolve_event_id_for_album(self, album_id: UUID) -> UUID | None:
        album = self.albums.get_by_id(album_id)
        if not album:
            return None
        if album.event_id:
            return album.event_id
        if album.parent_album_id:
            parent = self.albums.get_by_id(album.parent_album_id)
            if parent and parent.event_id:
                return parent.event_id
        return None

    def can_manage_event(self, user_id: UUID, event_id: UUID, *, role: UserRole | None = None) -> bool:
        if role == UserRole.ADMIN:
            return True
        return self.is_organizer(user_id, event_id)

    def can_upload_in_event(self, user_id: UUID, event_id: UUID, *, is_admin: bool = False) -> bool:
        if is_admin:
            return True
        if self.is_organizer(user_id, event_id):
            return True
        return self.is_event_member(user_id, event_id)

    def get_access_role_for_album(
        self, user_id: UUID | None, album_id: UUID, *, user_role: UserRole | None = None
    ) -> str | None:
        if user_id is None:
            return None
        album = self.albums.get_by_id(album_id)
        if not album:
            return None
        if user_role == UserRole.ADMIN or album.photographer_id == user_id:
            return EventAccessRole.OWNER

        event_id = self.resolve_event_id_for_album(album_id)
        if event_id and self.can_upload_in_event(user_id, event_id, is_admin=user_role == UserRole.ADMIN):
            if album.photographer_id != user_id:
                return EventAccessRole.UPLOAD
        return None

    def should_hide_financials_for_album(
        self, user_id: UUID | None, album_id: UUID, *, user_role: UserRole | None = None
    ) -> bool:
        role = self.get_access_role_for_album(user_id, album_id, user_role=user_role)
        return role == EventAccessRole.UPLOAD
