from datetime import datetime, timezone
from uuid import UUID

from sqlalchemy.orm import Session

from app.models.album_enrollment import AlbumEnrollment, AlbumEnrollmentStatus
from app.models.user import User, UserRole
from app.repositories.album_enrollment_repository import AlbumEnrollmentRepository
from app.repositories.album_member_repository import AlbumMemberRepository
from app.repositories.album_repository import AlbumRepository
from app.services.album_permission_service import AlbumPermissionService


class AlbumEnrollmentService:
    def __init__(self, db: Session):
        self.db = db
        self.albums = AlbumRepository(db)
        self.enrollments = AlbumEnrollmentRepository(db)
        self.members = AlbumMemberRepository(db)
        self.permissions = AlbumPermissionService(db)

    def list_available_albums(self, skip: int = 0, limit: int = 50):
        return self.enrollments.list_open_albums(skip=skip, limit=limit)

    def list_my_enrollments(self, user_id: UUID):
        return self.enrollments.list_by_user(user_id)

    def list_pending_for_album(self, album_id: UUID, actor: User):
        if not self.permissions.can_manage_album(actor.id, album_id, role=actor.role):
            raise ValueError("Álbum não pertence ao fotógrafo")
        return self.enrollments.list_by_album(album_id, status=AlbumEnrollmentStatus.PENDING)

    def enroll(self, album_id: UUID, user: User) -> AlbumEnrollment:
        if user.role != UserRole.PHOTOGRAPHER:
            raise ValueError("Apenas fotógrafos podem se inscrever em eventos.")

        album = self.albums.get_by_id(album_id)
        if not album:
            raise ValueError("Evento não encontrado.")
        if not getattr(album, "accepts_enrollments", False):
            raise ValueError("Este evento não aceita inscrições abertas.")
        if album.photographer_id == user.id:
            raise ValueError("Você já é o organizador deste evento.")
        if self.members.is_member(album_id, user.id):
            raise ValueError("Você já está autorizado a enviar fotos neste evento.")

        existing = self.enrollments.get_by_album_and_user(album_id, user.id)
        if existing:
            if existing.status == AlbumEnrollmentStatus.PENDING:
                raise ValueError("Sua inscrição já está aguardando aprovação.")
            if existing.status == AlbumEnrollmentStatus.APPROVED:
                raise ValueError("Sua inscrição já foi aprovada.")
            existing.status = AlbumEnrollmentStatus.PENDING
            existing.reviewed_by = None
            existing.reviewed_at = None
            self.db.commit()
            self.db.refresh(existing)
            return existing

        return self.enrollments.create(album_id, user.id)

    def approve(self, album_id: UUID, enrollment_id: UUID, actor: User) -> AlbumEnrollment:
        if not self.permissions.can_manage_album(actor.id, album_id, role=actor.role):
            raise ValueError("Álbum não pertence ao fotógrafo")

        enrollment = self.enrollments.get_by_id(enrollment_id)
        if not enrollment or enrollment.album_id != album_id:
            raise ValueError("Inscrição não encontrada.")
        if enrollment.status != AlbumEnrollmentStatus.PENDING:
            raise ValueError("Esta inscrição já foi analisada.")

        if not self.members.is_member(album_id, enrollment.user_id):
            self.members.add(album_id, enrollment.user_id, actor.id)

        return self.enrollments.update_status(
            enrollment, AlbumEnrollmentStatus.APPROVED, actor.id
        )

    def reject(self, album_id: UUID, enrollment_id: UUID, actor: User) -> AlbumEnrollment:
        if not self.permissions.can_manage_album(actor.id, album_id, role=actor.role):
            raise ValueError("Álbum não pertence ao fotógrafo")

        enrollment = self.enrollments.get_by_id(enrollment_id)
        if not enrollment or enrollment.album_id != album_id:
            raise ValueError("Inscrição não encontrada.")
        if enrollment.status != AlbumEnrollmentStatus.PENDING:
            raise ValueError("Esta inscrição já foi analisada.")

        return self.enrollments.update_status(
            enrollment, AlbumEnrollmentStatus.REJECTED, actor.id
        )
