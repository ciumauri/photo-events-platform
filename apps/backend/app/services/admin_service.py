"""
Serviço de administração: usuários, bloqueio, exclusão, armazenamento.
"""

from sqlalchemy.orm import Session
from sqlalchemy import select, delete, func, or_
from uuid import UUID
from fastapi import HTTPException, status

from app.repositories.user_repository import UserRepository
from app.models.user import User, UserRole, UserPlan
from app.models.album import Album
from app.models.photo import Photo
from app.models.order import Order, OrderItem
from app.models.event import Event
from app.models.photo_checkout_session import PhotoCheckoutSession
from app.models.photo_checkout_group_session import PhotoCheckoutGroupSession
from app.models.withdrawal_request import WithdrawalRequest
from app.models.wallet import Wallet, WalletAlbumBalance, WalletTransaction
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

        # Cascade manual: sessões de checkout → pedidos → fotos/álbuns/eventos → usuário
        album_ids = [r[0] for r in self.db.execute(select(Album.id).where(Album.photographer_id == user_id)).all()]
        order_stmt = select(Order.id).where(Order.user_id == user_id)
        if album_ids:
            order_stmt = order_stmt.union(select(Order.id).where(Order.album_id.in_(album_ids)))
        order_ids = [r[0] for r in self.db.execute(order_stmt).all()]

        pcs_filters = [PhotoCheckoutSession.user_id == user_id]
        if album_ids:
            pcs_filters.append(PhotoCheckoutSession.album_id.in_(album_ids))
        if order_ids:
            pcs_filters.append(PhotoCheckoutSession.order_id.in_(order_ids))
        self.db.execute(delete(PhotoCheckoutSession).where(or_(*pcs_filters)))

        self.db.execute(delete(PhotoCheckoutGroupSession).where(PhotoCheckoutGroupSession.user_id == user_id))

        withdrawal_filters = [WithdrawalRequest.user_id == user_id]
        if album_ids:
            withdrawal_filters.append(WithdrawalRequest.album_id.in_(album_ids))
        self.db.execute(delete(WithdrawalRequest).where(or_(*withdrawal_filters)))

        wallet_id = self.db.scalar(select(Wallet.id).where(Wallet.owner_id == user_id))
        if wallet_id:
            self.db.execute(delete(WalletTransaction).where(WalletTransaction.wallet_id == wallet_id))
            self.db.execute(delete(WalletAlbumBalance).where(WalletAlbumBalance.wallet_id == wallet_id))
            self.db.execute(delete(Wallet).where(Wallet.id == wallet_id))

        if order_ids:
            self.db.execute(delete(OrderItem).where(OrderItem.order_id.in_(order_ids)))
            self.db.execute(delete(Order).where(Order.id.in_(order_ids)))
        if album_ids:
            self.db.execute(delete(Photo).where(Photo.album_id.in_(album_ids)))
            self.db.execute(delete(Album).where(Album.id.in_(album_ids)))

        event_ids = [r[0] for r in self.db.execute(select(Event.id).where(Event.organizer_id == user_id)).all()]
        if event_ids:
            self.db.execute(delete(Event).where(Event.id.in_(event_ids)))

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
