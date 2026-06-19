"""Cria pedido a partir de sessão de compra (webhook ou clique) com comprovativos reais."""

from __future__ import annotations

import logging
import json
from decimal import Decimal
from uuid import UUID, uuid4

from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from app.models.order import Order, OrderItem, OrderStatus
from app.models.photo_checkout_session import PhotoCheckoutSession, PhotoCheckoutStatus
from app.models.photo_checkout_group_session import PhotoCheckoutGroupSession, PhotoCheckoutGroupStatus
from app.models.user import User
from app.schemas.order import GuestOrderCreate, OrderCreate, OrderItemCreate
from app.services.mercado_pago_payment_verify import get_mercado_pago_payment, verify_mercado_pago_payment_for_order
from app.services.mercado_pago_settings_service import MercadoPagoSettingsService
from app.services.order_service import OrderService
from app.services.photo_purchase_pricing import (
    build_group_items_and_total,
    build_order_items_and_total,
    items_to_json_string,
    order_items_from_json,
)
from app.services.stripe_payment_intent_verify import get_stripe_payment_intent, verify_stripe_payment_intent_for_order
from app.services.stripe_settings_service import StripeSettingsService
from app.services.email_service import email_service
from app.utils.checkout_identity import document_hash

log = logging.getLogger(__name__)


def group_items_signature(items_raw: list[dict]) -> str:
    rows: list[tuple[str, str, str]] = []
    for it in items_raw:
        rows.append(
            (
                str(it.get("album_id")),
                str(it.get("photo_id")),
                str(Decimal(str(it.get("price", 0))).quantize(Decimal("0.01"))),
            )
        )
    rows.sort(key=lambda x: (x[0], x[1]))
    return json.dumps(rows, ensure_ascii=False)


def parse_group_session_photo_ids(items_json: str) -> set[UUID]:
    try:
        raw = json.loads(items_json or "[]")
    except Exception:
        return set()
    if not isinstance(raw, list):
        return set()
    ids: set[UUID] = set()
    for it in raw:
        try:
            ids.add(UUID(str(it.get("photo_id"))))
        except Exception:
            continue
    return ids


def get_purchased_photo_ids_for_buyer(
    db: Session,
    *,
    user_id: UUID | None,
    customer_email: str | None,
) -> set[UUID]:
    email_l = (customer_email or "").strip().lower()
    q = (
        db.query(OrderItem.photo_id)
        .join(Order, Order.id == OrderItem.order_id)
        .filter(Order.status == OrderStatus.PAID)
    )
    owner_clauses = []
    if user_id is not None:
        owner_clauses.append(Order.user_id == user_id)
    if email_l:
        owner_clauses.append(func.lower(Order.customer_email) == email_l)
    if not owner_clauses:
        return set()
    rows = q.filter(or_(*owner_clauses)).all()
    return {row[0] for row in rows}


def group_session_fully_purchased(
    db: Session,
    gs: PhotoCheckoutGroupSession,
    *,
    user_id: UUID | None = None,
) -> bool:
    photo_ids = parse_group_session_photo_ids(gs.items_json)
    if not photo_ids:
        return False
    purchased = get_purchased_photo_ids_for_buyer(
        db,
        user_id=user_id or gs.user_id,
        customer_email=gs.customer_email,
    )
    return photo_ids.issubset(purchased)


def cancel_obsolete_pending_group_sessions(
    db: Session,
    *,
    photo_ids: set[UUID],
    user_id: UUID | None,
    customer_email: str,
    exclude_session_id: UUID | None = None,
) -> None:
    """Cancela rascunhos pendentes cujas fotos já foram compradas."""
    if not photo_ids:
        return
    email_l = (customer_email or "").strip().lower()
    owner_clauses = []
    if user_id is not None:
        owner_clauses.append(PhotoCheckoutGroupSession.user_id == user_id)
    if email_l:
        owner_clauses.append(PhotoCheckoutGroupSession.customer_email == email_l)
    if not owner_clauses:
        return

    pending = (
        db.query(PhotoCheckoutGroupSession)
        .filter(
            PhotoCheckoutGroupSession.status == PhotoCheckoutGroupStatus.PENDING.value,
            or_(*owner_clauses),
        )
        .all()
    )
    purchased = get_purchased_photo_ids_for_buyer(
        db,
        user_id=user_id,
        customer_email=email_l,
    )
    changed = False
    for gs in pending:
        if exclude_session_id is not None and gs.id == exclude_session_id:
            continue
        item_ids = parse_group_session_photo_ids(gs.items_json)
        if item_ids and item_ids.issubset(purchased):
            gs.status = PhotoCheckoutGroupStatus.CANCELED.value
            db.add(gs)
            changed = True
    if changed:
        db.commit()


def cancel_duplicate_group_drafts_for_payment(
    db: Session,
    *,
    customer_email: str,
    payer_document_hash: str | None,
    items_raw: list[dict],
    keep_session_id: UUID,
) -> None:
    """Remove rascunhos duplicados ao iniciar pagamento numa sessão nova."""
    email_l = (customer_email or "").strip().lower()
    if not email_l:
        return
    signature = group_items_signature(items_raw)
    q = db.query(PhotoCheckoutGroupSession).filter(
        PhotoCheckoutGroupSession.status == PhotoCheckoutGroupStatus.PENDING.value,
        PhotoCheckoutGroupSession.customer_email == email_l,
        PhotoCheckoutGroupSession.mercado_pago_payment_id.is_(None),
        PhotoCheckoutGroupSession.stripe_payment_intent_id.is_(None),
        PhotoCheckoutGroupSession.id != keep_session_id,
    )
    if payer_document_hash:
        q = q.filter(PhotoCheckoutGroupSession.payer_document_hash == payer_document_hash)
    changed = False
    for gs in q.all():
        try:
            stored_raw = json.loads(gs.items_json or "[]")
        except Exception:
            stored_raw = []
        if isinstance(stored_raw, list) and group_items_signature(stored_raw) == signature:
            gs.status = PhotoCheckoutGroupStatus.CANCELED.value
            db.add(gs)
            changed = True
    if changed:
        db.commit()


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


def create_photo_checkout_group_session(
    db: Session,
    *,
    items_raw: list[dict],
    customer_email: str,
    customer_name: str | None,
    user_id: UUID | None,
    assert_total: Decimal,
) -> PhotoCheckoutGroupSession:
    email_l = (customer_email or "").strip().lower()
    if not email_l:
        raise ValueError("Indique o email do pagador.")
    by_album_items, total = build_group_items_and_total(db, items_raw)
    if abs(total - assert_total) > Decimal("0.02"):
        raise ValueError("O total enviado não bate com o carrinho. Atualize a página e tente de novo.")
    if user_id:
        u = db.query(User).filter(User.id == user_id).first()
        if u and (u.email or "").strip().lower() != email_l:
            raise ValueError("O email do pagador deve ser o da conta com sessão iniciada.")
    # Guardamos o raw para reconstituir por álbum no fulfillment.
    sid = uuid4()
    s = PhotoCheckoutGroupSession(
        id=sid,
        customer_email=email_l,
        customer_name=(customer_name or "").strip() or None,
        user_id=user_id,
        items_json=json.dumps(items_raw, ensure_ascii=False),
        expected_total=total,
        status=PhotoCheckoutGroupStatus.PENDING.value,
    )
    db.add(s)
    db.flush()
    return s


def upsert_photo_checkout_group_draft(
    db: Session,
    *,
    items_raw: list[dict],
    customer_email: str,
    customer_name: str | None,
    payer_document_digits: str,
    user_id: UUID | None,
    assert_total: Decimal,
) -> PhotoCheckoutGroupSession:
    """
    Grava/atualiza rascunho multi-álbum sem id de gateway (retenção: abandonou antes do PIX/cartão).
    Um rascunho aberto por combinação email + hash(documento).
    """
    email_l = (customer_email or "").strip().lower()
    if not email_l:
        raise ValueError("Indique o email do pagador.")
    dh = document_hash(payer_document_digits)
    _items, total = build_group_items_and_total(db, items_raw)
    if abs(total - assert_total) > Decimal("0.02"):
        raise ValueError("O total enviado não bate com o carrinho. Atualize a página e tente de novo.")
    if user_id:
        u = db.query(User).filter(User.id == user_id).first()
        if u and (u.email or "").strip().lower() != email_l:
            raise ValueError("O email do pagador deve ser o da conta com sessão iniciada.")
    last4 = payer_document_digits[-4:] if len(payer_document_digits) >= 4 else None

    existing = (
        db.query(PhotoCheckoutGroupSession)
        .filter(
            PhotoCheckoutGroupSession.customer_email == email_l,
            PhotoCheckoutGroupSession.payer_document_hash == dh,
            PhotoCheckoutGroupSession.status == PhotoCheckoutGroupStatus.PENDING.value,
            PhotoCheckoutGroupSession.mercado_pago_payment_id.is_(None),
            PhotoCheckoutGroupSession.stripe_payment_intent_id.is_(None),
        )
        .order_by(PhotoCheckoutGroupSession.created_at.desc())
        .first()
    )
    if existing:
        existing.items_json = json.dumps(items_raw, ensure_ascii=False)
        existing.expected_total = total
        existing.customer_name = (customer_name or "").strip() or None
        if user_id:
            existing.user_id = user_id
        db.add(existing)
        db.flush()
        return existing

    sid = uuid4()
    s = PhotoCheckoutGroupSession(
        id=sid,
        customer_email=email_l,
        customer_name=(customer_name or "").strip() or None,
        payer_document_hash=dh,
        payer_document_last4=last4,
        user_id=user_id,
        items_json=json.dumps(items_raw, ensure_ascii=False),
        expected_total=total,
        status=PhotoCheckoutGroupStatus.PENDING.value,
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


def _fulfill_group(
    db: Session,
    session: PhotoCheckoutGroupSession,
    payment_method: str,
    mercadopago_payment_id: int | None,
    stripe_intent: str | None,
) -> list[UUID]:
    """
    Cria N pedidos (um por álbum). A verificação do gateway é feita 1x no total do grupo,
    então os pedidos individuais são gravados como PAID sem repetir comprovativo (evita
    colidir nos campos unique de payment_id).
    """
    raw_items = json.loads(session.items_json or "[]")
    if not isinstance(raw_items, list) or not raw_items:
        raise ValueError("Carrinho vazio")

    by_album_items, _ = build_group_items_and_total(db, raw_items)

    created_ids: list[UUID] = []
    svc = OrderService(db)
    buyer_user: User | None = None
    buyer_is_new = False
    buyer_temp_password: str | None = None
    for aid, ois in by_album_items.items():
        # OrderService aplica desconto progressivo baseado no album; `ois` já tem price por item,
        # mas o total será recalculado no serviço, garantindo consistência.
        if session.user_id:
            o = OrderCreate(
                album_id=aid,
                items=ois,
                payment_method=payment_method,  # type: ignore[arg-type]
                mercado_pago_payment_id=None,
                stripe_payment_intent_id=None,
            )
            order = svc.create_order_from_verified_payment_group(o, session.user_id)
            buyer_user = db.get(User, session.user_id)
        else:
            g = GuestOrderCreate(
                album_id=aid,
                customer_email=session.customer_email,
                customer_name=session.customer_name,
                items=ois,
                payment_method=payment_method,  # type: ignore[arg-type]
                mercado_pago_payment_id=None,
                stripe_payment_intent_id=None,
            )
            order, user, is_new, temp_pw = svc.create_guest_order_from_verified_payment_group(g)
            buyer_user = user
            if is_new:
                buyer_is_new = True
                buyer_temp_password = temp_pw
        created_ids.append(order.id)

    s2 = db.query(PhotoCheckoutGroupSession).filter(PhotoCheckoutGroupSession.id == session.id).first()
    if s2:
        s2.status = PhotoCheckoutGroupStatus.FULFILLED.value
        if mercadopago_payment_id is not None:
            s2.mercado_pago_payment_id = str(mercadopago_payment_id)
        if stripe_intent:
            s2.stripe_payment_intent_id = stripe_intent
        s2.order_ids_json = json.dumps([str(x) for x in created_ids], ensure_ascii=False)
        db.add(s2)
        db.commit()
    cancel_obsolete_pending_group_sessions(
        db,
        photo_ids=parse_group_session_photo_ids(session.items_json),
        user_id=session.user_id,
        customer_email=session.customer_email,
        exclude_session_id=session.id,
    )
    buyer_email = (session.customer_email or "").strip()
    if buyer_email and buyer_user:
        email_service.send_post_purchase_access_email(
            email=buyer_email,
            order_id=str(created_ids[0]) if created_ids else str(session.id),
            photos_count=len(raw_items),
            user_id=buyer_user.id,
            is_new_account=buyer_is_new,
            temp_password=buyer_temp_password,
        )
    return created_ids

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

    # Primeiro: sessão multi-álbum (1 pagamento → N pedidos)
    gs = (
        db.query(PhotoCheckoutGroupSession)
        .filter(PhotoCheckoutGroupSession.mercado_pago_payment_id == str(payment_id))
        .first()
    )
    if not gs:
        extg = str((data or {}).get("external_reference", "") or "").strip()
        if extg:
            try:
                gs = db.get(PhotoCheckoutGroupSession, UUID(extg))
            except Exception:
                gs = None
    if gs is not None:
        if gs.status == PhotoCheckoutGroupStatus.FULFILLED.value and (gs.order_ids_json or "").strip():
            return True
        stt = (data.get("status") or "").lower()
        if stt not in ("approved", "authorized"):
            return False
        pmi = (data.get("payment_method_id") or "").lower()
        is_pix = pmi == "pix"
        try:
            verify_mercado_pago_payment_for_order(
                creds["access_token"],
                payment_id,
                gs.expected_total,
                is_pix=is_pix,
            )
        except ValueError as e:
            log.info("MP group webhook: ainda não dá para concluir: %s", e)
            return False
        # grava pid na sessão se ainda não tinha
        if gs.mercado_pago_payment_id in (None, ""):
            gs.mercado_pago_payment_id = str(payment_id)
            db.add(gs)
            db.commit()
        m = "pix" if is_pix else "card"
        _fulfill_group(db, gs, m, payment_id, None)
        return True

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
    gid_s = (meta.get("photo_checkout_group_session_id") or "").strip() if isinstance(meta, dict) else ""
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
    gs: PhotoCheckoutGroupSession | None = None
    if gid_s:
        try:
            gs = db.get(PhotoCheckoutGroupSession, UUID(gid_s))
        except Exception:
            gs = None
    if gs is None:
        gs = (
            db.query(PhotoCheckoutGroupSession)
            .filter(PhotoCheckoutGroupSession.stripe_payment_intent_id == payment_intent_id.strip())
            .first()
        )

    if gs is not None:
        if gs.status == PhotoCheckoutGroupStatus.FULFILLED.value and (gs.order_ids_json or "").strip():
            return True
        try:
            verify_stripe_payment_intent_for_order(
                creds["secret_key"],
                payment_intent_id.strip(),
                gs.expected_total,
            )
        except ValueError as e:
            log.warning("Stripe group verify: %s", e)
            return False
        if not gs.stripe_payment_intent_id:
            gs.stripe_payment_intent_id = payment_intent_id.strip()
            db.add(gs)
            db.commit()
        _fulfill_group(db, gs, "card", None, payment_intent_id.strip())
        return True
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
