from datetime import datetime, timezone
from uuid import UUID

from sqlalchemy.orm import Session

from app.models.event_enrollment import EventEnrollment, EventEnrollmentStatus
from app.models.user import User, UserRole
from app.repositories.event_enrollment_repository import EventEnrollmentRepository
from app.repositories.event_member_repository import EventMemberRepository
from app.repositories.event_repository import EventRepository
from app.services.event_permission_service import EventPermissionService


class EventEnrollmentService:
    def __init__(self, db: Session):
        self.db = db
        self.events = EventRepository(db)
        self.enrollments = EventEnrollmentRepository(db)
        self.members = EventMemberRepository(db)
        self.permissions = EventPermissionService(db)

    def list_available_events(self, skip: int = 0, limit: int = 50):
        return self.enrollments.list_open_events(skip=skip, limit=limit)

    def list_my_enrollments(self, user_id: UUID):
        return self.enrollments.list_by_user(user_id)

    def list_pending_for_event(self, event_id: UUID, actor: User):
        if not self.permissions.can_manage_event(actor.id, event_id, role=actor.role):
            raise ValueError("Evento não pertence ao organizador.")
        return self.enrollments.list_by_event(event_id, status=EventEnrollmentStatus.PENDING)

    def list_for_event(
        self,
        event_id: UUID,
        actor: User,
        *,
        status: EventEnrollmentStatus | None = None,
    ):
        if not self.permissions.can_manage_event(actor.id, event_id, role=actor.role):
            raise ValueError("Evento não pertence ao organizador.")
        return self.enrollments.list_by_event(event_id, status=status)

    def enroll(self, event_id: UUID, user: User) -> EventEnrollment:
        if user.role != UserRole.PHOTOGRAPHER:
            raise ValueError("Apenas fotógrafos podem se inscrever em eventos.")

        event = self.events.get_by_id(event_id)
        if not event:
            raise ValueError("Evento não encontrado.")
        if not event.accepts_enrollments:
            raise ValueError("Este evento não aceita inscrições abertas.")
        if event.organizer_id == user.id:
            raise ValueError("Você já é o organizador deste evento.")
        if self.members.is_member(event_id, user.id):
            raise ValueError("Você já está autorizado a enviar fotos neste evento.")

        existing = self.enrollments.get_by_event_and_user(event_id, user.id)
        if existing:
            if existing.status == EventEnrollmentStatus.PENDING:
                raise ValueError("Sua inscrição já está aguardando aprovação.")
            if existing.status == EventEnrollmentStatus.APPROVED:
                raise ValueError("Sua inscrição já foi aprovada.")
            existing.status = EventEnrollmentStatus.PENDING
            existing.reviewed_by = None
            existing.reviewed_at = None
            self.db.commit()
            self.db.refresh(existing)
            return existing

        return self.enrollments.create(event_id, user.id)

    def approve(self, event_id: UUID, enrollment_id: UUID, actor: User) -> EventEnrollment:
        if not self.permissions.can_manage_event(actor.id, event_id, role=actor.role):
            raise ValueError("Evento não pertence ao organizador.")

        enrollment = self.enrollments.get_by_id(enrollment_id)
        if not enrollment or enrollment.event_id != event_id:
            raise ValueError("Inscrição não encontrada.")
        if enrollment.status != EventEnrollmentStatus.PENDING:
            raise ValueError("Esta inscrição já foi analisada.")

        if not self.members.is_member(event_id, enrollment.user_id):
            self.members.add(event_id, enrollment.user_id, actor.id)

        return self.enrollments.update_status(
            enrollment, EventEnrollmentStatus.APPROVED, actor.id
        )

    def reject(self, event_id: UUID, enrollment_id: UUID, actor: User) -> EventEnrollment:
        if not self.permissions.can_manage_event(actor.id, event_id, role=actor.role):
            raise ValueError("Evento não pertence ao organizador.")

        enrollment = self.enrollments.get_by_id(enrollment_id)
        if not enrollment or enrollment.event_id != event_id:
            raise ValueError("Inscrição não encontrada.")
        if enrollment.status != EventEnrollmentStatus.PENDING:
            raise ValueError("Esta inscrição já foi analisada.")

        return self.enrollments.update_status(
            enrollment, EventEnrollmentStatus.REJECTED, actor.id
        )
