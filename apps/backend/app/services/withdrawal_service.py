"""Criação de pedidos de saque e notificações por email."""

from __future__ import annotations

from datetime import datetime, timezone
from decimal import Decimal
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.album import Album
from app.models.user import User, UserRole
from app.models.wallet import TransactionType, Wallet, WalletTransaction
from app.models.withdrawal_request import WithdrawalRequest, WithdrawalRequestStatus
from app.services.email_service import EmailService
from app.services.photographer_wallet_balance import (
    fee_pct_from_settings,
    net_orders_by_album,
    withdrawal_sums_by_album,
)


def _quantize_money(v: Decimal) -> Decimal:
    return v.quantize(Decimal("0.01"))


def available_for_album(db: Session, album_id: UUID, photographer_id: UUID) -> Decimal:
    """Saldo disponível para novo saque neste álbum."""
    album = db.get(Album, album_id)
    if not album or album.photographer_id != photographer_id:
        raise ValueError("Álbum não encontrado ou não pertence ao fotógrafo.")
    fee = fee_pct_from_settings()
    net_map = net_orders_by_album(db, [album_id], fee)
    net_total = net_map.get(album_id, Decimal("0"))
    pend_pay = withdrawal_sums_by_album(db, [album_id])
    pending, paid = pend_pay.get(album_id, (Decimal("0"), Decimal("0")))
    return _quantize_money(net_total - pending - paid)


def create_withdrawal_request(
    db: Session,
    *,
    user: User,
    album_id: UUID,
    amount_brl: Decimal,
    pix_key: str | None,
    pix_key_type: str | None,
    account_holder: str | None,
) -> WithdrawalRequest:
    if user.role not in (UserRole.PHOTOGRAPHER, UserRole.ADMIN):
        raise ValueError("Apenas fotógrafos podem solicitar saque.")

    pk = (pix_key or "").strip() or (user.payout_pix_key or "").strip()
    if not pk:
        raise ValueError("Informe a chave PIX ou cadastre-a em «Dados para receber PIX».")

    ptype = (pix_key_type or user.payout_pix_key_type or "").strip() or None
    holder = (account_holder or "").strip() or (user.payout_account_holder or "").strip() or None

    amt = _quantize_money(Decimal(str(amount_brl)))
    if amt <= 0:
        raise ValueError("Valor inválido.")

    avail = available_for_album(db, album_id, user.id)
    if amt > avail:
        raise ValueError(f"Valor acima do disponível ({avail} BRL).")

    row = WithdrawalRequest(
        user_id=user.id,
        album_id=album_id,
        amount_brl=amt,
        pix_key_snapshot=pk[:255],
        pix_key_type_snapshot=ptype[:32] if ptype else None,
        account_holder_snapshot=holder[:200] if holder else None,
        status=WithdrawalRequestStatus.PENDING.value,
    )
    db.add(row)
    db.commit()
    db.refresh(row)

    es = EmailService()
    album = db.get(Album, album_id)
    album_name = album.name if album else str(album_id)
    es.send_withdrawal_request_admin_notification(
        photographer_email=user.email,
        album_name=album_name,
        amount_brl=str(amt),
        pix_key=pk,
        pix_type=ptype or "",
        account_holder=holder or "",
        request_id=str(row.id),
    )
    es.send_withdrawal_request_confirmation_photographer(
        photographer_email=user.email,
        album_name=album_name,
        amount_brl=str(amt),
    )
    return row


def _get_or_create_wallet(db: Session, owner_id: UUID) -> Wallet:
    w = db.query(Wallet).filter(Wallet.owner_id == owner_id).first()
    if w:
        return w
    w = Wallet(owner_id=owner_id)
    db.add(w)
    db.flush()
    return w


def admin_list_withdrawal_requests(
    db: Session,
    *,
    skip: int,
    limit: int,
    status_filter: str | None,
) -> tuple[list[dict], int]:
    """Lista pedidos de saque para o painel admin."""
    count_stmt = select(func.count(WithdrawalRequest.id))
    if status_filter and status_filter.strip():
        count_stmt = count_stmt.where(WithdrawalRequest.status == status_filter.strip().upper())
    total = db.scalar(count_stmt) or 0

    base = (
        select(WithdrawalRequest, User, Album)
        .join(User, WithdrawalRequest.user_id == User.id)
        .join(Album, WithdrawalRequest.album_id == Album.id)
    )
    if status_filter and status_filter.strip():
        base = base.where(WithdrawalRequest.status == status_filter.strip().upper())
    rows = (
        db.execute(base.order_by(WithdrawalRequest.created_at.desc()).offset(skip).limit(limit))
        .all()
    )
    items = []
    for wr, u, al in rows:
        items.append(
            {
                "id": wr.id,
                "user_id": wr.user_id,
                "photographer_email": u.email,
                "album_id": wr.album_id,
                "album_name": al.name,
                "amount_brl": wr.amount_brl,
                "pix_key_snapshot": wr.pix_key_snapshot,
                "pix_key_type_snapshot": wr.pix_key_type_snapshot,
                "account_holder_snapshot": wr.account_holder_snapshot,
                "status": wr.status,
                "admin_notes": wr.admin_notes,
                "created_at": wr.created_at,
                "processed_at": wr.processed_at,
            }
        )
    return items, int(total)


def admin_set_withdrawal_status(
    db: Session,
    *,
    request_id: UUID,
    new_status: str,
    admin_notes: str | None,
) -> WithdrawalRequest:
    wr = db.get(WithdrawalRequest, request_id)
    if not wr:
        raise ValueError("Pedido não encontrado.")
    if wr.status != WithdrawalRequestStatus.PENDING.value:
        raise ValueError("Só é possível alterar pedidos pendentes.")

    st = new_status.strip().upper()
    if st not in (WithdrawalRequestStatus.PAID.value, WithdrawalRequestStatus.REJECTED.value):
        raise ValueError("Estado inválido.")

    wr.status = st
    wr.admin_notes = (admin_notes or "").strip() or None
    wr.processed_at = datetime.now(timezone.utc)

    if st == WithdrawalRequestStatus.PAID.value:
        w = _get_or_create_wallet(db, wr.user_id)
        wt = WalletTransaction(
            wallet_id=w.id,
            album_id=wr.album_id,
            amount=wr.amount_brl,
            type=TransactionType.DEBIT,
            reference_id=wr.id,
        )
        db.add(wt)

    db.commit()
    db.refresh(wr)

    u = db.get(User, wr.user_id)
    al = db.get(Album, wr.album_id)
    es = EmailService()
    if u and al:
        es.send_withdrawal_status_update_photographer(
            photographer_email=u.email,
            album_name=al.name,
            amount_brl=str(wr.amount_brl),
            new_status=st,
            notes=wr.admin_notes or "",
        )
    return wr
