"""Cálculo de saldo líquido por álbum incluindo pedidos de saque."""

from __future__ import annotations

from decimal import Decimal
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.album import Album
from app.models.order import Order, OrderStatus
from app.models.withdrawal_request import WithdrawalRequest, WithdrawalRequestStatus
from app.services.platform_fee import photographer_net_from_gross


def fee_pct_from_settings() -> Decimal:
    from app.core.config import settings

    return Decimal(str(settings.platform_fee_percent))


def net_orders_by_album(db: Session, album_ids: list[UUID], fee: Decimal) -> dict[UUID, Decimal]:
    """Soma líquida (após comissão plataforma) por álbum a partir de pedidos PAID."""
    if not album_ids:
        return {}
    stmt = (
        select(Order)
        .where(Order.album_id.in_(album_ids))
        .where(Order.status == OrderStatus.PAID)
    )
    rows = list(db.scalars(stmt).all())
    per: dict[UUID, Decimal] = {}
    for o in rows:
        aid = o.album_id
        per[aid] = per.get(aid, Decimal("0")) + photographer_net_from_gross(Decimal(str(o.total_amount)), fee)
    return per


def withdrawal_sums_by_album(db: Session, album_ids: list[UUID]) -> dict[UUID, tuple[Decimal, Decimal]]:
    """
    Por álbum: (pending_total, paid_total) somando withdrawal_requests.
    """
    if not album_ids:
        return {}
    stmt = (
        select(
            WithdrawalRequest.album_id,
            WithdrawalRequest.status,
            func.sum(WithdrawalRequest.amount_brl),
        )
        .where(WithdrawalRequest.album_id.in_(album_ids))
        .where(
            WithdrawalRequest.status.in_(
                [WithdrawalRequestStatus.PENDING.value, WithdrawalRequestStatus.PAID.value]
            )
        )
        .group_by(WithdrawalRequest.album_id, WithdrawalRequest.status)
    )
    pending: dict[UUID, Decimal] = {}
    paid: dict[UUID, Decimal] = {}
    for aid, st, s in db.execute(stmt).all():
        amt = Decimal(str(s))
        if st == WithdrawalRequestStatus.PENDING.value:
            pending[aid] = pending.get(aid, Decimal("0")) + amt
        elif st == WithdrawalRequestStatus.PAID.value:
            paid[aid] = paid.get(aid, Decimal("0")) + amt
    out: dict[UUID, tuple[Decimal, Decimal]] = {}
    for aid in album_ids:
        out[aid] = (pending.get(aid, Decimal("0")), paid.get(aid, Decimal("0")))
    return out
