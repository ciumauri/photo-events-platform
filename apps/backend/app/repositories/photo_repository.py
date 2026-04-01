from uuid import UUID

from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.models.photo import Photo, PhotoProcessingStatus


class PhotoRepository:
    def __init__(self, db: Session):
        self.db = db

    def get_by_id(self, photo_id: UUID) -> Photo | None:
        """Obtém uma foto por ID"""
        stmt = select(Photo).where(Photo.id == photo_id)
        return self.db.scalar(stmt)

    def get_by_album(self, album_id: UUID) -> list[Photo]:
        """Obtém todas as fotos de um álbum"""
        stmt = select(Photo).where(Photo.album_id == album_id)
        return list(self.db.scalars(stmt).all())

    def save(self, photo: Photo) -> Photo:
        """Cria ou atualiza foto."""
        self.db.add(photo)
        self.db.commit()
        self.db.refresh(photo)
        self.db.expire(photo, ["album", "order_items"])
        return photo

    def create(self, photo: Photo) -> Photo:
        """Cria uma nova foto"""
        return self.save(photo)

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
