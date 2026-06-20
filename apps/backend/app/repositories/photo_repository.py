from uuid import UUID

from sqlalchemy import and_, case, func, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.photo import Photo, PhotoProcessingStatus


class DuplicatePhotoError(ValueError):
    """Foto com o mesmo conteúdo já existe no álbum."""


def _album_photo_display_order():
    """Prioridade na grelha: com miniatura → ready → mais recentes."""
    has_thumb = case(
        (
            and_(
                Photo.thumbnail_path.isnot(None),
                Photo.thumbnail_path != "",
            ),
            0,
        ),
        else_=1,
    )
    status_rank = case(
        (Photo.processing_status == PhotoProcessingStatus.READY.value, 0),
        (Photo.processing_status == PhotoProcessingStatus.PROCESSING.value, 1),
        (Photo.processing_status == PhotoProcessingStatus.PENDING.value, 2),
        else_=3,
    )
    return (has_thumb.asc(), status_rank.asc(), Photo.created_at.desc())


class PhotoRepository:
    def __init__(self, db: Session):
        self.db = db

    def get_by_id(self, photo_id: UUID) -> Photo | None:
        """Obtém uma foto por ID"""
        stmt = select(Photo).where(Photo.id == photo_id)
        return self.db.scalar(stmt)

    def get_by_album(self, album_id: UUID) -> list[Photo]:
        """Obtém todas as fotos de um álbum"""
        stmt = (
            select(Photo)
            .where(Photo.album_id == album_id)
            .order_by(*_album_photo_display_order())
        )
        return list(self.db.scalars(stmt).all())

    def get_by_album_ids(self, album_ids: list[UUID]) -> list[Photo]:
        """Obtém fotos de vários álbuns (ex.: álbum raiz + subpastas)."""
        if not album_ids:
            return []
        stmt = (
            select(Photo)
            .where(Photo.album_id.in_(album_ids))
            .order_by(*_album_photo_display_order())
        )
        return list(self.db.scalars(stmt).all())

    def count_by_album(self, album_id: UUID) -> int:
        stmt = select(func.count()).select_from(Photo).where(Photo.album_id == album_id)
        return int(self.db.scalar(stmt) or 0)

    def get_by_album_paginated(
        self, album_id: UUID, *, skip: int = 0, limit: int = 100
    ) -> list[Photo]:
        stmt = (
            select(Photo)
            .where(Photo.album_id == album_id)
            .order_by(*_album_photo_display_order())
            .offset(skip)
            .limit(limit)
        )
        return list(self.db.scalars(stmt).all())

    def get_by_album_and_ids(self, album_id: UUID, photo_ids: list[UUID]) -> list[Photo]:
        if not photo_ids:
            return []
        stmt = (
            select(Photo)
            .where(Photo.album_id == album_id, Photo.id.in_(photo_ids))
            .order_by(*_album_photo_display_order())
        )
        return list(self.db.scalars(stmt).all())

    def find_active_by_album_and_content_hash(
        self, album_id: UUID, content_hash: str
    ) -> Photo | None:
        """Foto não-falha com o mesmo hash no álbum (bloqueia duplicata exata)."""
        if not content_hash:
            return None
        stmt = (
            select(Photo)
            .where(
                Photo.album_id == album_id,
                Photo.content_hash == content_hash,
                Photo.processing_status != PhotoProcessingStatus.FAILED.value,
            )
            .limit(1)
        )
        return self.db.scalar(stmt)

    def save(self, photo: Photo) -> Photo:
        """Cria ou atualiza foto."""
        self.db.add(photo)
        self.db.commit()
        self.db.refresh(photo)
        self.db.expire(photo, ["album", "order_items"])
        return photo

    def create(self, photo: Photo) -> Photo:
        """Cria uma nova foto"""
        try:
            return self.save(photo)
        except IntegrityError:
            self.db.rollback()
            raise DuplicatePhotoError("Esta foto já foi enviada para este álbum.") from None

    def claim_photo_for_processing(self, photo_id: UUID) -> bool:
        """pending → processing (uma linha). Retorna True se esta instância ganhou o job."""
        stmt = (
            update(Photo)
            .where(
                Photo.id == photo_id,
                Photo.processing_status == PhotoProcessingStatus.PENDING.value,
            )
            .values(processing_status=PhotoProcessingStatus.PROCESSING.value)
        )
        result = self.db.execute(stmt)
        self.db.commit()
        return result.rowcount > 0

    def delete(self, photo: Photo) -> None:
        """Deleta uma foto"""
        self.db.delete(photo)
        self.db.commit()
