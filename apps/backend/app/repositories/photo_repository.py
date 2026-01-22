from sqlalchemy.orm import Session, selectinload
from sqlalchemy import select
from uuid import UUID
from app.models.photo import Photo


class PhotoRepository:
    def __init__(self, db: Session):
        self.db = db

    def get_by_id(self, photo_id: UUID) -> Photo | None:
        """Obtém uma foto por ID"""
        stmt = select(Photo).where(Photo.id == photo_id)
        return self.db.scalar(stmt)

    def get_by_event(self, event_id: UUID) -> list[Photo]:
        """Obtém todas as fotos de um evento"""
        stmt = select(Photo).where(Photo.event_id == event_id)
        return list(self.db.scalars(stmt).all())

    def create(self, photo: Photo) -> Photo:
        """Cria uma nova foto"""
        self.db.add(photo)
        self.db.commit()
        self.db.refresh(photo)
        # Expirar relacionamentos para evitar recursão na serialização
        self.db.expire(photo, ['event', 'order_items'])
        return photo

    def delete(self, photo: Photo) -> None:
        """Deleta uma foto"""
        self.db.delete(photo)
        self.db.commit()
