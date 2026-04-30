"""Cria pedido a partir de sessão de compra (webhook ou clique) com comprovativos reais."""

from __future__ import annotations

import logging
from decimal import Decimal
from uuid import UUID, uuid4

from sqlalchemy.orm import Session

from app.models.photo_checkout_session import PhotoCheckoutSession, PhotoCheckoutStatus
from app.models.user import User
from app.schemas.order import GuestOrderCreate, OrderCreate, OrderItemCreate
from app.services.mercado_pago_payment_verify import get_mercado_pago_payment, verify_mercado_pago_payment_for_order
from app.services.mercado_pago_settings_service import MercadoPagoSettingsService
from app.services.order_service import OrderService
from app.services.photo_purchase_pricing import build_order_items_and_total, items_to_json_string, order_items_from_json
from app.services.stripe_payment_intent_verify import get_stripe_payment_intent, verify_stripe_payment_intent_for_order
from app.services.stripe_settings_service import StripeSettingsService

log = logging.getLogger(__name__)


def create_photo_checkout_session(
    db: Session,
    *,
    album_id: UUID,
    items_raw: list[dict],
    customer_email: str,
    customer_name: str | None,
    user_id: UUID | None,
    assert_total: Decimal,
) -> PhotoCheckoutSession:
    email_l = (customer_email or "").strip().lower()
    if not email_l:
        raise ValueError("Indique o email do pagador.")
    _items, total = build_order_items_and_total(db, album_id, items_raw)
    if abs(total - assert_total) > Decimal("0.02"):
        raise ValueError("O total enviado não bate com o carrinho. Atualize a página e tente de novo.")
    if user_id:
        u = db.query(User).filter(User.id == user_id).first()
        if u and (u.email or "").strip().lower() != email_l:
            raise ValueError("O email do pagador deve ser o da conta com sessão iniciada.")
    sid = uuid4()
    s = PhotoCheckoutSession(
        id=sid,
        customer_email=email_l,
        customer_name=(customer_name or "").strip() or None,
        user_id=user_id,
        album_id=album_id,
        items_json=items_to_json_string(_items),
        expected_total=total,
        status=PhotoCheckoutStatus.PENDING.value,
    )
    db.add(s)
    db.flush()
    return s


def _fulfill(
    db: Session,
    session: PhotoCheckoutSession,
    payment_method: str,
    mercadopago_payment_id: int | None,
    stripe_intent: str | None,
) -> None:
    ois: list[OrderItemCreate] = order_items_from_json(session.items_json)
    svc = OrderService(db)
    if session.user_id:
        o = OrderCreate(
            album_id=session.album_id,
            items=ois,
            payment_method=payment_method,  # type: ignore[arg-type]
            mercado_pago_payment_id=mercadopago_payment_id,
            stripe_payment_intent_id=stripe_intent,
        )
        order = svc.create_order(o, session.user_id)
    else:
        g = GuestOrderCreate(
            album_id=session.album_id,
            customer_email=session.customer_email,
            customer_name=session.customer_name,
            items=ois,
            payment_method=payment_method,  # type: ignore[arg-type]
            mercado_pago_payment_id=mercadopago_payment_id,
            stripe_payment_intent_id=stripe_intent,
        )
        order, _, _ = svc.create_guest_order(g)

    s2 = db.query(PhotoCheckoutSession).filter(PhotoCheckoutSession.id == session.id).first()
    if s2:
        s2.order_id = order.id
        s2.status = PhotoCheckoutStatus.FULFILLED.value
        if mercadopago_payment_id is not None:
            s2.mercado_pago_payment_id = str(mercadopago_payment_id)
        if stripe_intent:
            s2.stripe_payment_intent_id = stripe_intent
        db.add(s2)
        db.commit()
    else:
        log.error("Sessão %s desapareceu após criar pedido", session.id)


def try_fulfill_mercadopago_payment(
    db: Session,
    payment_id: int,
) -> bool:
    """True = sessão nossa e pedido criado ou já concluído. False = ignora (não é compra de fotos desta app)."""
    creds = MercadoPagoSettingsService(db).get_active_credentials()
    if not creds or not creds.get("access_token"):
        log.warning("MP fulfill %s: credenciais MP em falta no painel", payment_id)
        return False
    try:
        data = get_mercado_pago_payment(creds["access_token"], payment_id)
    except ValueError as e:
        log.warning("MP fulfill %s: GET payment falhou (token/ambiente errado?): %s", payment_id, e)
        return False
    s = (
        db.query(PhotoCheckoutSession)
        .filter(PhotoCheckoutSession.mercado_pago_payment_id == str(payment_id))
        .first()
    )
    if not s:
        ext = str((data or {}).get("external_reference", "") or "").strip()
        if not ext:
            log.info(
                "MP fulfill %s: resposta MP sem external_reference; não dá para ligar a uma sessão de checkout.",
                payment_id,
            )
            return False
        try:
            s = db.get(PhotoCheckoutSession, UUID(ext))
        except Exception:
            s = None
    if s is None:
        log.info(
            "MP fulfill %s: pagamento com ref %r mas sessão inexistente na base (UUID inválido ou apagada).",
            payment_id,
            (data or {}).get("external_reference", "") or "",
        )
        return False
    if s.status == PhotoCheckoutStatus.FULFILLED.value and s.order_id is not None:
        return True
    stt = (data.get("status") or "").lower()
    if stt not in ("approved", "authorized"):
        log.info(
            "MP fulfill %s: estado ainda %r (aguarde aprovação; o MP pode reenviar o webhook).",
            payment_id,
            stt,
        )
        return False
    pmi = (data.get("payment_method_id") or "").lower()
    is_pix = pmi == "pix"
    try:
        verify_mercado_pago_payment_for_order(
            creds["access_token"],
            payment_id,
            s.expected_total,
            is_pix=is_pix,
        )
    except ValueError as e:
        log.info("MP webhook: ainda não dá para concluir: %s", e)
        return False
    if s.mercado_pago_payment_id in (None, ""):
        s.mercado_pago_payment_id = str(payment_id)
        db.add(s)
        db.commit()
    m = "pix" if is_pix else "card"
    _fulfill(db, s, m, payment_id, None)
    return True


def try_fulfill_stripe_payment_intent(
    db: Session,
    payment_intent_id: str,
) -> bool:
    creds = StripeSettingsService(db).get_active_credentials()
    if not creds or not creds.get("secret_key"):
        return False
    data = get_stripe_payment_intent(creds["secret_key"], payment_intent_id)
    st = (data.get("status") or "").lower()
    if st not in ("succeeded", "processing", "requires_capture"):
        return False
    meta = data.get("metadata") or {}
    sid_s = (meta.get("photo_checkout_session_id") or "").strip() if isinstance(meta, dict) else ""
    s: PhotoCheckoutSession | None
    s = (
        db.query(PhotoCheckoutSession)
        .filter(PhotoCheckoutSession.stripe_payment_intent_id == payment_intent_id.strip())
        .first()
    )
    if not s and sid_s:
        try:
            s = db.get(PhotoCheckoutSession, UUID(sid_s))
        except Exception:
            s = None
    if s is None:
        return False
    if s.status == PhotoCheckoutStatus.FULFILLED.value and s.order_id:
        return True
    try:
        verify_stripe_payment_intent_for_order(
            creds["secret_key"],
            payment_intent_id.strip(),
            s.expected_total,
        )
    except ValueError as e:
        log.warning("Stripe futfill verify: %s", e)
        return False
    if not s.stripe_payment_intent_id:
        s.stripe_payment_intent_id = payment_intent_id.strip()
        db.add(s)
        db.commit()
    _fulfill(
        db,
        s,
        "card",
        None,
        payment_intent_id.strip(),
    )
    return True
