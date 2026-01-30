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

    def get_by_album(self, album_id: UUID) -> list[Photo]:
        """Obtém todas as fotos de um álbum"""
        stmt = select(Photo).where(Photo.album_id == album_id)
        return list(self.db.scalars(stmt).all())

    def create(self, photo: Photo) -> Photo:
        """Cria uma nova foto"""
        self.db.add(photo)
        self.db.commit()
        self.db.refresh(photo)
        # Expirar relacionamentos para evitar recursão na serialização
        self.db.expire(photo, ['album', 'order_items'])
        return photo

    def delete(self, photo: Photo) -> None:
        """Deleta uma foto"""
        self.db.delete(photo)
        self.db.commit()
