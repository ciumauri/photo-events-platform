"""
API do dashboard do fotógrafo.
Stats e wallet calculados a partir de Orders (status PAID) e álbuns do fotógrafo.
"""
from decimal import Decimal
from uuid import UUID

from fastapi import APIRouter, Depends
from sqlalchemy import select, func
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.api.dependencies import require_role
from app.models.user import User
from app.models.album import Album
from app.models.photo import Photo
from app.models.order import Order, OrderStatus
from app.services.platform_fee import photographer_net_from_gross
from app.schemas.dashboard import (
    DashboardStatsResponse,
    DashboardWalletResponse,
    RecentSaleResponse,
    AlbumBalanceResponse,
)

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"])


def _platform_fee_decimal() -> Decimal:
    return Decimal(str(settings.platform_fee_percent))


def _order_net_for_photographer(order: Order) -> Decimal:
    return photographer_net_from_gross(Decimal(str(order.total_amount)), _platform_fee_decimal())


@router.get("/stats", response_model=DashboardStatsResponse)
def get_dashboard_stats(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["PHOTOGRAPHER", "ADMIN"])),
):
    """
    Estatísticas do dashboard: álbuns, fotos, vendas, receita e vendas recentes.
    Apenas fotógrafo (ou admin) vê dados dos próprios álbums.
    """
    photographer_id = current_user.id

    # Álbuns do fotógrafo
    albums_stmt = select(Album.id).where(Album.photographer_id == photographer_id)
    album_ids = [r[0] for r in db.execute(albums_stmt).all()]

    total_albums = len(album_ids)
    if not album_ids:
        return DashboardStatsResponse(
            total_albums=0,
            total_photos=0,
            total_sales=0,
            total_revenue=Decimal("0"),
            pending_withdrawal=Decimal("0"),
            recent_sales=[],
        )

    # Total de fotos (em qualquer um dos meus álbuns)
    total_photos_stmt = select(func.count(Photo.id)).where(Photo.album_id.in_(album_ids))
    total_photos = db.scalar(total_photos_stmt) or 0

    # Pedidos PAID dos meus álbuns
    orders_stmt = (
        select(Order)
        .where(Order.album_id.in_(album_ids))
        .where(Order.status == OrderStatus.PAID)
    )
    paid_orders = list(db.scalars(orders_stmt).all())

    total_sales = len(paid_orders)
    fee = _platform_fee_decimal()
    total_revenue = sum(photographer_net_from_gross(Decimal(str(o.total_amount)), fee) for o in paid_orders)

    # Vendas recentes (últimas 15, por data de criação)
    recent_orders_stmt = (
        select(Order)
        .where(Order.album_id.in_(album_ids))
        .where(Order.status == OrderStatus.PAID)
        .order_by(Order.created_at.desc())
        .limit(15)
    )
    recent_orders = list(db.scalars(recent_orders_stmt).all())

    recent_sales = []
    for order in recent_orders:
        album = db.get(Album, order.album_id)
        album_name = album.name if album else "Álbum"
        customer_name = None
        if order.user_id:
            user = db.get(User, order.user_id)
            if user:
                customer_name = getattr(user, "name", None) or user.email
        else:
            customer_name = order.customer_email
        recent_sales.append(
            RecentSaleResponse(
                id=str(order.id),
                album_name=album_name,
                amount=_order_net_for_photographer(order),
                date=order.created_at,
                customer_name=customer_name,
            )
        )

    return DashboardStatsResponse(
        total_albums=total_albums,
        total_photos=total_photos,
        total_sales=total_sales,
        total_revenue=total_revenue,
        pending_withdrawal=Decimal("0"),  # Sem sistema de saque por enquanto
        recent_sales=recent_sales,
    )


@router.get("/wallet", response_model=DashboardWalletResponse)
def get_dashboard_wallet(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["PHOTOGRAPHER", "ADMIN"])),
):
    """
    Resumo da carteira: saldo total e por álbum, a partir de pedidos PAID.
    Valores são líquidos para o fotógrafo (bruto do pedido menos comissão da plataforma).
    """
    photographer_id = current_user.id

    albums_stmt = (
        select(Album)
        .where(Album.photographer_id == photographer_id)
    )
    my_albums = {a.id: a for a in db.scalars(albums_stmt).all()}
    album_ids = list(my_albums.keys())

    if not album_ids:
        return DashboardWalletResponse(
            photographer_id=str(photographer_id),
            total_balance=Decimal("0"),
            available_balance=Decimal("0"),
            pending_balance=Decimal("0"),
            albums=[],
        )

    # Por álbum: pedidos PAID — somar líquido (bruto − comissão plataforma) por pedido
    orders_stmt = (
        select(Order)
        .where(Order.album_id.in_(album_ids))
        .where(Order.status == OrderStatus.PAID)
    )
    paid_list = list(db.scalars(orders_stmt).all())
    fee = _platform_fee_decimal()
    per_album_gross: dict[UUID, Decimal] = {}
    for o in paid_list:
        aid = o.album_id
        per_album_gross[aid] = per_album_gross.get(aid, Decimal("0")) + photographer_net_from_gross(
            Decimal(str(o.total_amount)), fee
        )

    albums_balance: list[AlbumBalanceResponse] = []
    total_balance = Decimal("0")

    for album_id, net_total in per_album_gross.items():
        total_balance += net_total
        album = my_albums.get(album_id)
        name = album.name if album else str(album_id)
        albums_balance.append(
            AlbumBalanceResponse(
                album_id=str(album_id),
                album_name=name,
                total_sales=net_total,
                pending_amount=Decimal("0"),
                available_amount=net_total,
                withdrawn_amount=Decimal("0"),
            )
        )

    return DashboardWalletResponse(
        photographer_id=str(photographer_id),
        total_balance=total_balance,
        available_balance=total_balance,
        pending_balance=Decimal("0"),
        albums=albums_balance,
    )
