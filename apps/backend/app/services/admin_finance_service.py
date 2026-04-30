"""Agregações financeiras para o painel admin."""

from __future__ import annotations

from decimal import Decimal

from sqlalchemy import String, cast, func, or_, select
from sqlalchemy.orm import Session, aliased

from app.models.album import Album
from app.models.order import Order, OrderStatus, PaymentProvider
from app.models.user import User
from app.models.wallet import TransactionType, Wallet, WalletTransaction
from app.services.platform_fee import photographer_net_from_gross
from app.core.config import settings


def _fee_pct() -> Decimal:
    return Decimal(str(settings.platform_fee_percent))


def _provider_key(p: PaymentProvider | None) -> str:
    if p is None:
        return "UNKNOWN"
    return p.value if hasattr(p, "value") else str(p)


def finance_summary(db: Session) -> dict:
    fee = _fee_pct()
    rows = db.execute(
        select(Order.total_amount, Order.payment_provider).where(Order.status == OrderStatus.PAID)
    ).all()
    paid_orders_count = len(rows)
    total_gross = sum((Decimal(str(r[0])) for r in rows), Decimal("0"))
    total_net = sum(
        (photographer_net_from_gross(Decimal(str(r[0])), fee) for r in rows),
        Decimal("0"),
    )
    total_platform = (total_gross - total_net).quantize(Decimal("0.01"))

    by_provider: dict[str, Decimal] = {}
    for gross, prov in rows:
        k = _provider_key(prov)
        by_provider[k] = by_provider.get(k, Decimal("0")) + Decimal(str(gross))

    return {
        "platform_fee_percent": fee,
        "paid_orders_count": paid_orders_count,
        "total_gross_brl": total_gross.quantize(Decimal("0.01")),
        "total_platform_fee_brl": total_platform,
        "total_photographer_net_brl": total_net.quantize(Decimal("0.01")),
        "by_payment_provider": {k: v.quantize(Decimal("0.01")) for k, v in by_provider.items()},
    }


def _sales_filters(
    photographer,
    buyer,
    search: str | None,
):
    """Expressões de filtro partilhadas entre contagem e listagem."""

    def apply(q):
        q = q.where(Order.status == OrderStatus.PAID)
        if search and search.strip():
            term = f"%{search.strip()}%"
            oid_fragment = search.strip().replace("-", "")
            q = q.where(
                or_(
                    Album.name.ilike(term),
                    photographer.email.ilike(term),
                    Order.customer_email.ilike(term),
                    cast(Order.id, String).ilike(f"%{oid_fragment}%"),
                )
            )
        return q

    return apply


def list_paid_sales(
    db: Session,
    *,
    skip: int,
    limit: int,
    search: str | None,
) -> tuple[list[dict], int]:
    fee = _fee_pct()
    photographer = aliased(User)
    buyer = aliased(User)

    count_stmt = (
        select(func.count(Order.id))
        .join(Album, Order.album_id == Album.id)
        .join(photographer, Album.photographer_id == photographer.id)
        .outerjoin(buyer, Order.user_id == buyer.id)
    )
    count_stmt = _sales_filters(photographer, buyer, search)(count_stmt)
    total = db.scalar(count_stmt) or 0

    list_stmt = (
        select(Order, Album, photographer, buyer)
        .join(Album, Order.album_id == Album.id)
        .join(photographer, Album.photographer_id == photographer.id)
        .outerjoin(buyer, Order.user_id == buyer.id)
    )
    list_stmt = _sales_filters(photographer, buyer, search)(list_stmt)
    list_stmt = list_stmt.order_by(Order.created_at.desc()).offset(skip).limit(limit)
    result_rows = db.execute(list_stmt).all()

    items: list[dict] = []
    for order, album, photog, buyer_user in result_rows:
        gross = Decimal(str(order.total_amount))
        net = photographer_net_from_gross(gross, fee)
        pf = (gross - net).quantize(Decimal("0.01"))
        cust = (buyer_user.email if buyer_user else None) or order.customer_email
        items.append(
            {
                "order_id": str(order.id),
                "created_at": order.created_at,
                "gross_amount_brl": gross,
                "platform_fee_brl": pf,
                "photographer_net_brl": net,
                "payment_provider": _provider_key(order.payment_provider) if order.payment_provider else None,
                "mercado_pago_payment_id": order.mercado_pago_payment_id,
                "stripe_payment_intent_id": order.stripe_payment_intent_id,
                "album_id": str(album.id),
                "album_name": album.name,
                "photographer_id": str(photog.id),
                "photographer_email": photog.email,
                "customer_email": cust,
            }
        )
    return items, int(total)


def list_withdrawals(
    db: Session,
    *,
    skip: int,
    limit: int,
) -> tuple[list[dict], int]:
    """Histórico de débitos na carteira (saques / saídas)."""
    photographer = aliased(User)
    count_stmt = (
        select(func.count())
        .select_from(WalletTransaction)
        .join(Wallet, WalletTransaction.wallet_id == Wallet.id)
        .join(photographer, Wallet.owner_id == photographer.id)
        .join(Album, WalletTransaction.album_id == Album.id)
        .where(WalletTransaction.type == TransactionType.DEBIT)
    )
    total = db.scalar(count_stmt) or 0

    stmt = (
        select(WalletTransaction, photographer, Album)
        .join(Wallet, WalletTransaction.wallet_id == Wallet.id)
        .join(photographer, Wallet.owner_id == photographer.id)
        .join(Album, WalletTransaction.album_id == Album.id)
        .where(WalletTransaction.type == TransactionType.DEBIT)
        .order_by(WalletTransaction.created_at.desc())
        .offset(skip)
        .limit(limit)
    )
    rows = db.execute(stmt).all()
    items = []
    for wt, photog, album in rows:
        items.append(
            {
                "id": str(wt.id),
                "created_at": wt.created_at,
                "amount_brl": Decimal(str(wt.amount)),
                "album_id": str(album.id),
                "album_name": album.name,
                "photographer_id": str(photog.id),
                "photographer_email": photog.email,
                "reference_id": str(wt.reference_id) if wt.reference_id else None,
            }
        )
    return items, int(total)
