import secrets
from datetime import datetime, timedelta, timezone
from uuid import UUID

from sqlalchemy.orm import Session

from app.models.user import User, UserRole
from app.repositories.album_member_repository import AlbumMemberRepository
from app.repositories.album_invitation_repository import AlbumInvitationRepository
from app.repositories.album_repository import AlbumRepository
from app.repositories.event_member_repository import EventMemberRepository
from app.repositories.event_repository import EventRepository
from app.services.album_permission_service import AlbumPermissionService

DEFAULT_INVITE_EXPIRY_DAYS = 14


class AlbumMemberService:
    def __init__(self, db: Session):
        self.db = db
        self.albums = AlbumRepository(db)
        self.members = AlbumMemberRepository(db)
        self.invitations = AlbumInvitationRepository(db)
        self.permissions = AlbumPermissionService(db)

    def _ensure_owner(self, album_id: UUID, actor: User) -> None:
        if not self.permissions.can_manage_album(actor.id, album_id, role=actor.role):
            raise ValueError("Álbum não pertence ao fotógrafo")

    def list_members(self, album_id: UUID, actor: User):
        self._ensure_owner(album_id, actor)
        return self.members.list_by_album(album_id)

    def add_member_by_email(self, album_id: UUID, email: str, actor: User):
        self._ensure_owner(album_id, actor)
        album = self.albums.get_by_id(album_id)
        if not album:
            raise ValueError("Álbum não encontrado")

        user = self.members.get_user_by_email(email)
        if not user:
            raise ValueError("Usuário não encontrado. O fotógrafo precisa se cadastrar na plataforma.")
        if user.role != UserRole.PHOTOGRAPHER:
            raise ValueError("Apenas usuários com perfil de fotógrafo podem ser convidados.")
        if user.id == album.photographer_id:
            raise ValueError("O dono do álbum já tem acesso total.")
        if self.members.is_member(album_id, user.id):
            raise ValueError("Este fotógrafo já está associado ao álbum.")

        return self.members.add(album_id, user.id, actor.id)

    def remove_member(self, album_id: UUID, user_id: UUID, actor: User) -> bool:
        self._ensure_owner(album_id, actor)
        album = self.albums.get_by_id(album_id)
        if not album:
            raise ValueError("Álbum não encontrado")
        if user_id == album.photographer_id:
            raise ValueError("Não é possível remover o dono do álbum.")
        if not self.members.remove(album_id, user_id):
            raise ValueError("Membro não encontrado neste álbum.")
        return True

    def _add_collaborating_album_tree(self, albums: dict, album, user_id: UUID) -> None:
        if not album or album.photographer_id == user_id:
            return
        albums[album.id] = album
        if getattr(album, "allows_subalbums", False):
            for child in self.albums.get_children(album.id, published_only=False):
                if child.photographer_id != user_id:
                    albums[child.id] = child

    def list_collaborating_albums(self, user_id: UUID):
        albums: dict = {}

        for album_id in self.members.list_album_ids_for_user(user_id):
            album = self.albums.get_by_id(album_id)
            if album:
                self._add_collaborating_album_tree(albums, album, user_id)

        event_repo = EventRepository(self.db)
        event_members = EventMemberRepository(self.db)
        for event_id in event_members.list_event_ids_for_user(user_id):
            event = event_repo.get_by_id(event_id)
            if not event or event.organizer_id == user_id:
                continue
            for album in event_repo.list_albums(event_id):
                self._add_collaborating_album_tree(albums, album, user_id)

        return sorted(albums.values(), key=lambda a: a.date, reverse=True)

    def create_invitation(
        self,
        album_id: UUID,
        actor: User,
        *,
        email: str | None = None,
        expires_in_days: int = DEFAULT_INVITE_EXPIRY_DAYS,
    ):
        self._ensure_owner(album_id, actor)
        album = self.albums.get_by_id(album_id)
        if not album:
            raise ValueError("Álbum não encontrado")

        if email:
            user = self.members.get_user_by_email(email)
            if user and user.id == album.photographer_id:
                raise ValueError("O dono do álbum não precisa de convite.")

        token = secrets.token_urlsafe(32)
        expires_at = datetime.now(timezone.utc) + timedelta(days=max(1, min(expires_in_days, 90)))
        return self.invitations.create(
            album_id=album_id,
            token=token,
            email=email.strip().lower() if email else None,
            invited_by=actor.id,
            expires_at=expires_at,
        )

    def list_invitations(self, album_id: UUID, actor: User):
        self._ensure_owner(album_id, actor)
        return self.invitations.list_pending_by_album(album_id)

    def get_invitation_preview(self, token: str):
        invitation = self.invitations.get_by_token(token)
        if not invitation:
            raise ValueError("Convite não encontrado.")
        if invitation.email and invitation.accepted_at is not None:
            raise ValueError("Este convite já foi utilizado.")
        expires_at = invitation.expires_at
        if expires_at.tzinfo is None:
            expires_at = expires_at.replace(tzinfo=timezone.utc)
        if expires_at < datetime.now(timezone.utc):
            raise ValueError("Este convite expirou.")
        return invitation

    def accept_invitation(self, token: str, user: User):
        if user.role != UserRole.PHOTOGRAPHER:
            raise ValueError("Apenas fotógrafos podem aceitar convites.")

        invitation = self.get_invitation_preview(token)
        album = invitation.album
        if not album:
            raise ValueError("Álbum não encontrado.")

        if album.photographer_id == user.id:
            raise ValueError("Você já é o dono deste álbum.")

        if invitation.email and invitation.email.lower() != user.email.lower():
            raise ValueError("Este convite foi enviado para outro e-mail.")

        if not self.members.is_member(album.id, user.id):
            self.members.add(album.id, user.id, invitation.invited_by)

        # Link genérico (sem e-mail) permanece válido para outros fotógrafos até expirar.
        if invitation.email:
            self.invitations.mark_accepted(invitation, user.id)
        return album
