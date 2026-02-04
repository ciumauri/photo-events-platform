"""
Serviço de administração: usuários, bloqueio, exclusão, armazenamento.
"""

from sqlalchemy.orm import Session
from sqlalchemy import select, delete, func
from uuid import UUID
from fastapi import HTTPException, status

from app.repositories.user_repository import UserRepository
from app.models.user import User, UserRole, UserPlan
from app.models.album import Album
from app.models.photo import Photo
from app.models.order import Order, OrderItem
from app.schemas.user import AdminUserUpdate


class AdminService:
    def __init__(self, db: Session):
        self.db = db
        self.user_repo = UserRepository(db)

    def list_users(
        self,
        skip: int = 0,
        limit: int = 50,
        role: str | None = None,
        search_email: str | None = None,
    ) -> tuple[list[User], int]:
        return self.user_repo.list_all(skip=skip, limit=limit, role=role, search_email=search_email)

    def get_user(self, user_id: UUID) -> User | None:
        return self.user_repo.get_by_id(user_id)

    def update_user_block(self, user_id: UUID, data: AdminUserUpdate, admin_id: UUID) -> User:
        user = self.user_repo.get_by_id(user_id)
        if not user:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Usuário não encontrado")
        if user_id == admin_id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Você não pode bloquear ou desbloquear a si mesmo.",
            )
        if user.role == UserRole.ADMIN:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Não é permitido alterar bloqueio de outro administrador.",
            )
        if data.is_blocked is not None:
            user.is_blocked = data.is_blocked
        if data.block_reason is not None:
            user.block_reason = data.block_reason.strip() or None
        if data.plan is not None:
            user.plan = data.plan
        return self.user_repo.update(user)

    def delete_user(self, user_id: UUID, admin_id: UUID) -> None:
        if user_id == admin_id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Você não pode excluir a si mesmo.",
            )
        user = self.user_repo.get_by_id(user_id)
        if not user:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Usuário não encontrado")
        if user.role == UserRole.ADMIN:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Não é permitido excluir outro administrador.",
            )

        # Cascade: order_items -> orders (user ou álbuns do fotógrafo) -> photos -> albums -> user
        album_ids = [r[0] for r in self.db.execute(select(Album.id).where(Album.photographer_id == user_id)).all()]
        order_stmt = select(Order.id).where(Order.user_id == user_id)
        if album_ids:
            order_stmt = order_stmt.union(select(Order.id).where(Order.album_id.in_(album_ids)))
        order_ids = [r[0] for r in self.db.execute(order_stmt).all()]
        if order_ids:
            self.db.execute(delete(OrderItem).where(OrderItem.order_id.in_(order_ids)))
            self.db.execute(delete(Order).where(Order.id.in_(order_ids)))
        if album_ids:
            self.db.execute(delete(Photo).where(Photo.album_id.in_(album_ids)))
        self.db.execute(delete(Album).where(Album.photographer_id == user_id))
        self.db.execute(delete(User).where(User.id == user_id))
        self.db.commit()

    def get_storage_stats(self) -> dict:
        """Retorna estatísticas de armazenamento: total de usuários, eventos, fotos; por fotógrafo."""
        total_users = self.db.scalar(select(func.count()).select_from(User)) or 0
        total_events = self.db.scalar(select(func.count()).select_from(Album)) or 0
        total_photos = self.db.scalar(select(func.count()).select_from(Photo)) or 0
        photographers = (
            self.db.execute(
                select(User.id, User.email, User.slug, func.count(Album.id).label("events_count"))
                .outerjoin(Album, Album.photographer_id == User.id)
                .where(User.role == UserRole.PHOTOGRAPHER)
                .group_by(User.id, User.email, User.slug)
            )
        ).all()
        by_photographer = []
        for row in photographers:
            photo_count = self.db.scalar(
                select(func.count()).select_from(Photo).join(Album).where(Album.photographer_id == row[0])
            ) or 0
            by_photographer.append({
                "user_id": str(row[0]),
                "email": row[1],
                "slug": row[2],
                "events_count": row[3],
                "photos_count": photo_count,
            })
        return {
            "total_users": total_users,
            "total_events": total_events,
            "total_photos": total_photos,
            "by_photographer": by_photographer,
        }
