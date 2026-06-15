from uuid import UUID

from sqlalchemy.orm import Session

from app.models.user import UserRole
from app.models.album import AlbumStatus
from app.repositories.album_member_repository import AlbumMemberRepository
from app.repositories.album_repository import AlbumRepository
from app.services.event_permission_service import EventPermissionService, EventAccessRole


class AlbumAccessRole:
    OWNER = "owner"
    UPLOAD = "upload"


class AlbumPermissionService:
    def __init__(self, db: Session):
        self.db = db
        self.albums = AlbumRepository(db)
        self.members = AlbumMemberRepository(db)
        self.event_permissions = EventPermissionService(db)

    def is_owner(self, user_id: UUID, album_id: UUID) -> bool:
        album = self.albums.get_by_id(album_id)
        return album is not None and album.photographer_id == user_id

    def is_direct_member(self, user_id: UUID, album_id: UUID) -> bool:
        return self.members.is_member(album_id, user_id)

    def is_parent_member(self, user_id: UUID, album_id: UUID) -> bool:
        album = self.albums.get_by_id(album_id)
        if not album or not album.parent_album_id:
            return False
        return self.members.is_member(album.parent_album_id, user_id)

    def _is_event_upload_member(self, user_id: UUID, album_id: UUID, *, is_admin: bool = False) -> bool:
        event_id = self.event_permissions.resolve_event_id_for_album(album_id)
        if not event_id:
            return False
        return self.event_permissions.can_upload_in_event(user_id, event_id, is_admin=is_admin)

    def can_upload(self, user_id: UUID, album_id: UUID, *, is_admin: bool = False) -> bool:
        if is_admin:
            return True
        if self.is_owner(user_id, album_id):
            return True
        if self.is_direct_member(user_id, album_id):
            return True
        if self.is_parent_member(user_id, album_id):
            return True
        if self._is_event_upload_member(user_id, album_id, is_admin=is_admin):
            return True
        return False

    def can_manage_album(self, user_id: UUID, album_id: UUID, *, role: UserRole | None = None) -> bool:
        if role == UserRole.ADMIN:
            return True
        return self.is_owner(user_id, album_id)

    def get_access_role(
        self, user_id: UUID | None, album_id: UUID, *, user_role: UserRole | None = None
    ) -> str | None:
        if user_id is None:
            return None
        if user_role == UserRole.ADMIN or self.is_owner(user_id, album_id):
            return AlbumAccessRole.OWNER
        if self.is_direct_member(user_id, album_id) or self.is_parent_member(user_id, album_id):
            return AlbumAccessRole.UPLOAD
        event_role = self.event_permissions.get_access_role_for_album(
            user_id, album_id, user_role=user_role
        )
        if event_role == EventAccessRole.UPLOAD:
            return AlbumAccessRole.UPLOAD
        return None

    def should_hide_financials(self, user_id: UUID | None, album_id: UUID, *, user_role: UserRole | None = None) -> bool:
        access = self.get_access_role(user_id, album_id, user_role=user_role)
        return access == AlbumAccessRole.UPLOAD

    def can_view_album(
        self,
        user_id: UUID | None,
        album_id: UUID,
        *,
        user_role: UserRole | None = None,
    ) -> bool:
        """Visitante: só álbum publicado (link direto). Privado some da listagem, mas abre com URL."""
        album = self.albums.get_by_id(album_id)
        if not album:
            return False
        if user_role == UserRole.ADMIN:
            return True
        if user_id is not None:
            if self.is_owner(user_id, album_id):
                return True
            if self.get_access_role(user_id, album_id, user_role=user_role):
                return True
            if self.is_parent_member(user_id, album_id):
                return True
        status = album.status.value if hasattr(album.status, "value") else album.status
        return status == AlbumStatus.PUBLISHED.value
