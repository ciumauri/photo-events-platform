"""
API do dashboard do fotógrafo.
Stats e wallet calculados a partir de Orders (status PAID) e álbuns do fotógrafo.
"""
from decimal import Decimal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select, func
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.api.dependencies import require_role
from app.models.user import User
from app.models.album import Album
from app.models.photo import Photo
from app.models.order import Order, OrderStatus
from app.models.withdrawal_request import WithdrawalRequest, WithdrawalRequestStatus
from app.services.platform_fee import photographer_net_from_gross
from app.services.photographer_wallet_balance import net_orders_by_album, withdrawal_sums_by_album
from app.services.withdrawal_service import create_withdrawal_request
from app.schemas.withdrawal import WithdrawalCreate, WithdrawalRequestResponse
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

    pend_stmt = (
        select(func.coalesce(func.sum(WithdrawalRequest.amount_brl), 0))
        .where(WithdrawalRequest.album_id.in_(album_ids))
        .where(WithdrawalRequest.status == WithdrawalRequestStatus.PENDING.value)
    )
    pending_wd_global = Decimal(str(db.scalar(pend_stmt) or 0)).quantize(Decimal("0.01"))

    return DashboardStatsResponse(
        total_albums=total_albums,
        total_photos=total_photos,
        total_sales=total_sales,
        total_revenue=total_revenue,
        pending_withdrawal=pending_wd_global,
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

    fee = _platform_fee_decimal()
    net_by_album = net_orders_by_album(db, album_ids, fee)
    wd_by_album = withdrawal_sums_by_album(db, album_ids)

    albums_balance: list[AlbumBalanceResponse] = []
    total_lifetime = Decimal("0")
    total_avail = Decimal("0")
    total_pend = Decimal("0")

    for album_id in album_ids:
        album = my_albums.get(album_id)
        if not album:
            continue
        net_total = net_by_album.get(album_id, Decimal("0"))
        pend_amt, paid_amt = wd_by_album.get(album_id, (Decimal("0"), Decimal("0")))
        avail = (net_total - pend_amt - paid_amt).quantize(Decimal("0.01"))
        total_lifetime += net_total
        total_avail += avail
        total_pend += pend_amt
        if net_total <= 0 and pend_amt <= 0 and paid_amt <= 0:
            continue
        albums_balance.append(
            AlbumBalanceResponse(
                album_id=str(album_id),
                album_name=album.name,
                total_sales=net_total.quantize(Decimal("0.01")),
                pending_amount=pend_amt.quantize(Decimal("0.01")),
                available_amount=avail,
                withdrawn_amount=paid_amt.quantize(Decimal("0.01")),
            )
        )

    albums_balance.sort(key=lambda x: x.album_name.lower())

    return DashboardWalletResponse(
        photographer_id=str(photographer_id),
        total_balance=total_lifetime.quantize(Decimal("0.01")),
        available_balance=total_avail.quantize(Decimal("0.01")),
        pending_balance=total_pend.quantize(Decimal("0.01")),
        albums=albums_balance,
    )


@router.post(
    "/withdrawals",
    response_model=WithdrawalRequestResponse,
    summary="Solicitar saque PIX (notifica admin e fotógrafo por email)",
)
def request_withdrawal(
    body: WithdrawalCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["PHOTOGRAPHER", "ADMIN"])),
):
    try:
        row = create_withdrawal_request(
            db,
            user=current_user,
            album_id=body.album_id,
            amount_brl=body.amount_brl,
            pix_key=body.pix_key,
            pix_key_type=body.pix_key_type,
            account_holder=body.account_holder,
        )
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e)) from e
    return WithdrawalRequestResponse(
        id=row.id,
        album_id=row.album_id,
        amount_brl=row.amount_brl,
        status=row.status,
        pix_key_snapshot=row.pix_key_snapshot,
        created_at=row.created_at,
    )
