from datetime import datetime, timezone
from uuid import UUID

from sqlalchemy import select, func
from sqlalchemy.orm import Session, joinedload

from app.models.album_enrollment import AlbumEnrollment, AlbumEnrollmentStatus
from app.models.album import Album, AlbumStatus


class AlbumEnrollmentRepository:
    def __init__(self, db: Session):
        self.db = db

    def get_by_id(self, enrollment_id: UUID) -> AlbumEnrollment | None:
        stmt = (
            select(AlbumEnrollment)
            .options(joinedload(AlbumEnrollment.user))
            .where(AlbumEnrollment.id == enrollment_id)
        )
        return self.db.scalar(stmt)

    def get_by_album_and_user(self, album_id: UUID, user_id: UUID) -> AlbumEnrollment | None:
        stmt = select(AlbumEnrollment).where(
            AlbumEnrollment.album_id == album_id,
            AlbumEnrollment.user_id == user_id,
        )
        return self.db.scalar(stmt)

    def list_by_album(
        self, album_id: UUID, *, status: AlbumEnrollmentStatus | None = None
    ) -> list[AlbumEnrollment]:
        stmt = (
            select(AlbumEnrollment)
            .options(joinedload(AlbumEnrollment.user))
            .where(AlbumEnrollment.album_id == album_id)
        )
        if status is not None:
            stmt = stmt.where(AlbumEnrollment.status == status)
        stmt = stmt.order_by(AlbumEnrollment.created_at.desc())
        return list(self.db.scalars(stmt).all())

    def list_by_user(self, user_id: UUID) -> list[AlbumEnrollment]:
        stmt = (
            select(AlbumEnrollment)
            .join(Album, AlbumEnrollment.album_id == Album.id)
            .options(joinedload(AlbumEnrollment.album))
            .where(AlbumEnrollment.user_id == user_id)
            .order_by(func.lower(Album.name).asc())
        )
        return list(self.db.scalars(stmt).all())

    def list_open_albums(self, skip: int = 0, limit: int = 50) -> list[Album]:
        stmt = (
            select(Album)
            .options(joinedload(Album.photographer))
            .where(Album.parent_album_id.is_(None))
            .where(Album.deleted_at.is_(None))
            .where(Album.status == AlbumStatus.PUBLISHED)
            .where(Album.accepts_enrollments.is_(True))
            .order_by(func.lower(Album.name).asc())
            .offset(skip)
            .limit(limit)
        )
        return list(self.db.scalars(stmt).all())

    def create(self, album_id: UUID, user_id: UUID) -> AlbumEnrollment:
        row = AlbumEnrollment(
            album_id=album_id,
            user_id=user_id,
            status=AlbumEnrollmentStatus.PENDING,
        )
        self.db.add(row)
        self.db.commit()
        self.db.refresh(row)
        return row

    def update_status(
        self,
        enrollment: AlbumEnrollment,
        status: AlbumEnrollmentStatus,
        reviewer_id: UUID,
    ) -> AlbumEnrollment:
        enrollment.status = status
        enrollment.reviewed_by = reviewer_id
        enrollment.reviewed_at = datetime.now(timezone.utc)
        self.db.commit()
        self.db.refresh(enrollment)
        return enrollment
