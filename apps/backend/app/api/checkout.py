"""
Configuração pública de checkout (encaminhamento, chaves publicáveis) + sessão para webhooks.
"""

from __future__ import annotations

import json
from decimal import Decimal
from uuid import UUID

from fastapi import APIRouter, Depends, Header, HTTPException, Response, status
from jose import JWTError
from sqlalchemy import and_, or_
from sqlalchemy.orm import Session

from app.api.dependencies import OptionalUser
from app.core.database import get_db
from app.models.order import Order
from app.models.photo_checkout_session import PhotoCheckoutSession, PhotoCheckoutStatus
from app.models.photo_checkout_group_session import PhotoCheckoutGroupSession, PhotoCheckoutGroupStatus
from app.models.user import User
from app.schemas.checkout_card import (
    MercadoPagoCardPaymentCreate,
    MercadoPagoCardPaymentResponse,
    StripePaymentIntentCreate,
    StripePaymentIntentResponse,
)
from app.schemas.checkout_config import PublicCheckoutConfigResponse
from app.schemas.checkout_group_draft import (
    GroupCheckoutDraftUpsert,
    GroupCheckoutDraftUpsertResponse,
    GroupSessionListItem,
    GroupSessionResumeResponse,
)
from app.schemas.checkout_pix import MercadoPagoPixPaymentCreate, MercadoPagoPixPaymentResponse
from app.schemas.photo_purchase_group_draft import PhotoGroupItemDraft
from app.utils.br_documents import mercado_pago_identification_from_digits, split_payer_name
from app.schemas.photo_checkout_session_poll import PhotoCheckoutSessionPollResponse
from app.services.mercado_pago_card_service import create_card_payment as mp_create_card_payment
from app.services.mercado_pago_payment_verify import get_mercado_pago_payment
from app.services.mercado_pago_pix_service import create_pix_payment
from app.services.mercado_pago_settings_service import MercadoPagoSettingsService
from app.services.mercado_pago_user_messages import friendly_mercado_pago_error
from app.services.payment_routing_service import PaymentRoutingService
from app.services.photo_checkout_fulfillment import (
    cancel_duplicate_group_drafts_for_payment,
    create_photo_checkout_session,
    create_photo_checkout_group_session,
    group_session_fully_purchased,
    try_fulfill_mercadopago_payment,
    try_fulfill_stripe_payment_intent,
    upsert_photo_checkout_group_draft,
)
from app.services.stripe_payment_intent_service import create_payment_intent as stripe_create_payment_intent
from app.services.stripe_settings_service import StripeSettingsService
from app.services.guest_checkout_tokens import build_guest_session_tokens
from app.utils.checkout_identity import build_identity_token, decode_identity_token, document_hash
from app.utils.br_documents import digits_only

from pydantic import BaseModel, EmailStr, Field

router = APIRouter(prefix="/api/checkout", tags=["checkout"])


def _group_items_signature(items_raw: list[dict]) -> str:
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


def _decode_checkout_identity_header(x_checkout_identity: str | None) -> dict | None:
    if not x_checkout_identity or not str(x_checkout_identity).strip():
        return None
    try:
        return decode_identity_token(str(x_checkout_identity).strip())
    except JWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token de identidade inválido ou expirado.",
        ) from None


def _assert_group_session_access(
    _db: Session,
    gs: PhotoCheckoutGroupSession,
    current_user: User | None,
    identity: dict | None,
) -> None:
    ok = False
    if current_user is not None and gs.user_id is not None and gs.user_id == current_user.id:
        ok = True
    if identity:
        em = (identity.get("email") or "").strip().lower()
        dh = identity.get("doc_hash") or ""
        if em and dh and gs.customer_email == em and gs.payer_document_hash == dh:
            ok = True
    if current_user is not None and gs.user_id is None:
        if (gs.customer_email or "").strip().lower() == (current_user.email or "").strip().lower():
            ok = True
    if not ok:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Acesso negado a esta sessão.")


class CheckoutIdentityCreate(BaseModel):
    email: EmailStr
    payer_document: str = Field(min_length=11, max_length=20)


def _poll_photo_checkout_session_by_row(
    session_id: UUID,
    response: Response,
    db: Session,
    s: PhotoCheckoutSession | None,
) -> PhotoCheckoutSessionPollResponse:
    # Nunca cachear: CDN/browser pode devolver PENDING antigo.
    response.headers["Cache-Control"] = "no-store, no-cache, must-revalidate, max-age=0"
    response.headers["Pragma"] = "no-cache"
    response.headers["Expires"] = "0"
    if s is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Sessão não encontrada")
    # Se o pagamento já existe na sessão mas o webhook não concluiu ainda (timing/retries),
    # tenta concluir aqui também — isso permite atualização automática mesmo se o MP atrasar.
    if s.status != PhotoCheckoutStatus.FULFILLED.value or s.order_id is None:
        try:
            if s.mercado_pago_payment_id:
                try_fulfill_mercadopago_payment(db, int(str(s.mercado_pago_payment_id)))
            elif s.stripe_payment_intent_id:
                try_fulfill_stripe_payment_intent(db, str(s.stripe_payment_intent_id))
        except Exception:
            # Poll deve ser tolerante: se a verificação falhar (ainda pending, rate limit, etc),
            # devolve estado atual sem quebrar o cliente.
            pass
        s = db.get(PhotoCheckoutSession, session_id)
        if s is None or s.status != PhotoCheckoutStatus.FULFILLED.value or s.order_id is None:
            return PhotoCheckoutSessionPollResponse(status=(s.status if s else "PENDING"))
    o = db.get(Order, s.order_id)
    if o is None:
        return PhotoCheckoutSessionPollResponse(status="PENDING", error="pedido em sincronização")
    owner = db.get(User, o.user_id)
    if s.user_id and owner is not None:
        return PhotoCheckoutSessionPollResponse(status="FULFILLED", order_id=o.id)
    if owner is not None and not s.user_id:
        access, refresh, u = build_guest_session_tokens(owner)
        return PhotoCheckoutSessionPollResponse(
            status="FULFILLED",
            order_id=o.id,
            access_token=access,
            refresh_token=refresh,
            is_new_user=False,
            user=u.model_dump(),
        )
    return PhotoCheckoutSessionPollResponse(status="FULFILLED", order_id=o.id, error="sem user")


def _poll_photo_checkout_group_session_by_row(
    session_id: UUID,
    response: Response,
    db: Session,
    s: PhotoCheckoutGroupSession | None,
) -> PhotoCheckoutSessionPollResponse:
    response.headers["Cache-Control"] = "no-store, no-cache, must-revalidate, max-age=0"
    response.headers["Pragma"] = "no-cache"
    response.headers["Expires"] = "0"
    if s is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Sessão não encontrada")
    if s.status != PhotoCheckoutGroupStatus.FULFILLED.value or not (s.order_ids_json or "").strip():
        try:
            if s.mercado_pago_payment_id:
                try_fulfill_mercadopago_payment(db, int(str(s.mercado_pago_payment_id)))
            elif s.stripe_payment_intent_id:
                try_fulfill_stripe_payment_intent(db, str(s.stripe_payment_intent_id))
        except Exception:
            pass
        s = db.get(PhotoCheckoutGroupSession, session_id)
        if s is None or s.status != PhotoCheckoutGroupStatus.FULFILLED.value or not (s.order_ids_json or "").strip():
            return PhotoCheckoutSessionPollResponse(status=(s.status if s else "PENDING"))
    try:
        ids_raw = json.loads(s.order_ids_json or "[]")
        ids = [UUID(str(x)) for x in (ids_raw or [])]
    except Exception:
        ids = []
    owner = db.get(User, s.user_id) if s.user_id else db.query(User).filter(User.email == s.customer_email).first()
    if s.user_id and owner is not None:
        return PhotoCheckoutSessionPollResponse(status="FULFILLED", order_ids=ids)
    if owner is not None and not s.user_id:
        access, refresh, u = build_guest_session_tokens(owner)
        return PhotoCheckoutSessionPollResponse(
            status="FULFILLED",
            order_ids=ids,
            access_token=access,
            refresh_token=refresh,
            is_new_user=False,
            user=u.model_dump(),
        )
    return PhotoCheckoutSessionPollResponse(status="FULFILLED", order_ids=ids, error="sem user")


@router.get(
    "/payment-config",
    response_model=PublicCheckoutConfigResponse,
    summary="Config de pagamento para o checkout (chaves + encaminhamento)",
)
def get_payment_config(db: Session = Depends(get_db)):
    return PaymentRoutingService(db).get_public_config()


@router.post(
    "/identity-token",
    summary="Token para recuperar pagamentos pendentes por email+CPF/CNPJ",
)
def create_checkout_identity_token(body: CheckoutIdentityCreate):
    d = digits_only(body.payer_document)
    if len(d) not in (11, 14):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="CPF/CNPJ inválido.")
    h = document_hash(d)
    return {"identity_token": build_identity_token(email=str(body.email), doc_hash=h)}


@router.post(
    "/group-draft",
    response_model=GroupCheckoutDraftUpsertResponse,
    summary="Gravar rascunho multi-álbum (email+documento) sem iniciar pagamento",
)
def upsert_group_checkout_draft_route(
    body: GroupCheckoutDraftUpsert,
    db: Session = Depends(get_db),
    current_user: User | None = Depends(OptionalUser),
):
    user_id = current_user.id if current_user is not None else None
    doc_digits = digits_only(body.payer_document)
    if len(doc_digits) not in (11, 14):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="CPF/CNPJ inválido.")
    items_raw = [i.model_dump(mode="json") for i in body.photo_purchase_group.items]
    cust_name = body.photo_purchase_group.customer_name or body.customer_name
    try:
        gs = upsert_photo_checkout_group_draft(
            db,
            items_raw=items_raw,
            customer_email=str(body.payer_email),
            customer_name=cust_name,
            payer_document_digits=doc_digits,
            user_id=user_id,
            assert_total=body.transaction_amount,
        )
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e)) from e
    db.commit()
    h = document_hash(doc_digits)
    return GroupCheckoutDraftUpsertResponse(
        checkout_group_session_id=gs.id,
        identity_token=build_identity_token(email=str(body.payer_email), doc_hash=h),
        expected_total=gs.expected_total,
    )


@router.get(
    "/my-group-sessions",
    response_model=list[GroupSessionListItem],
    summary="Listar sessões de checkout multi-álbum pendentes ou canceladas",
)
def list_my_group_sessions(
    db: Session = Depends(get_db),
    current_user: User | None = Depends(OptionalUser),
    x_checkout_identity: str | None = Header(None, alias="X-Checkout-Identity"),
):
    identity = _decode_checkout_identity_header(x_checkout_identity)
    if current_user is None and identity is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Inicie sessão ou envie o cabeçalho X-Checkout-Identity.",
        )
    clauses: list = []
    if current_user is not None:
        clauses.append(PhotoCheckoutGroupSession.user_id == current_user.id)
    if identity is not None:
        em = (identity.get("email") or "").strip().lower()
        dh = identity.get("doc_hash") or ""
        if em and dh:
            clauses.append(
                and_(
                    PhotoCheckoutGroupSession.customer_email == em,
                    PhotoCheckoutGroupSession.payer_document_hash == dh,
                )
            )
    q = (
        db.query(PhotoCheckoutGroupSession)
        .filter(
            PhotoCheckoutGroupSession.status.in_(
                [
                    PhotoCheckoutGroupStatus.PENDING.value,
                    PhotoCheckoutGroupStatus.CANCELED.value,
                ]
            ),
            or_(*clauses),
        )
        .order_by(PhotoCheckoutGroupSession.created_at.desc())
    )
    out: list[GroupSessionListItem] = []
    changed = False
    for gs in q.all():
        if group_session_fully_purchased(
            db,
            gs,
            user_id=current_user.id if current_user is not None else None,
        ):
            gs.status = PhotoCheckoutGroupStatus.CANCELED.value
            db.add(gs)
            changed = True
            continue
        try:
            raw_items = json.loads(gs.items_json or "[]")
        except Exception:
            raw_items = []
        album_ids_u: list[UUID] = []
        for it in raw_items:
            try:
                album_ids_u.append(UUID(str(it.get("album_id"))))
            except Exception:
                continue
        album_ids = list(dict.fromkeys(album_ids_u))
        out.append(
            GroupSessionListItem(
                id=gs.id,
                status=gs.status,
                expected_total=Decimal(str(gs.expected_total)),
                created_at=gs.created_at,
                item_count=len(raw_items),
                album_ids=album_ids,
                has_open_payment=bool(
                    (gs.mercado_pago_payment_id or "").strip() or (gs.stripe_payment_intent_id or "").strip()
                ),
                customer_email=gs.customer_email,
                customer_name=gs.customer_name,
            )
        )
    if changed:
        db.commit()
    return out


@router.get(
    "/group-sessions/{session_id}/resume",
    response_model=GroupSessionResumeResponse,
    summary="Dados para retomar o carrinho (multi-álbum)",
)
def resume_group_checkout_session(
    session_id: UUID,
    db: Session = Depends(get_db),
    current_user: User | None = Depends(OptionalUser),
    x_checkout_identity: str | None = Header(None, alias="X-Checkout-Identity"),
):
    identity = _decode_checkout_identity_header(x_checkout_identity)
    if current_user is None and identity is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Inicie sessão ou envie o cabeçalho X-Checkout-Identity.",
        )
    gs = db.get(PhotoCheckoutGroupSession, session_id)
    if gs is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Sessão não encontrada")
    _assert_group_session_access(db, gs, current_user, identity)
    try:
        raw_items = json.loads(gs.items_json or "[]")
    except Exception:
        raw_items = []
    items: list[PhotoGroupItemDraft] = []
    for it in raw_items:
        try:
            items.append(
                PhotoGroupItemDraft(
                    album_id=UUID(str(it["album_id"])),
                    photo_id=UUID(str(it["photo_id"])),
                    price=Decimal(str(it.get("price", 0))),
                )
            )
        except Exception:
            continue
    return GroupSessionResumeResponse(
        id=gs.id,
        status=gs.status,
        customer_email=gs.customer_email,
        customer_name=gs.customer_name,
        expected_total=Decimal(str(gs.expected_total)),
        items=items,
        mercado_pago_payment_id=(gs.mercado_pago_payment_id or None),
        stripe_payment_intent_id=(gs.stripe_payment_intent_id or None),
    )


@router.post(
    "/group-sessions/{session_id}/cancel",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Cancelar rascunho (sem pagamento iniciado)",
)
def cancel_group_checkout_session(
    session_id: UUID,
    db: Session = Depends(get_db),
    current_user: User | None = Depends(OptionalUser),
    x_checkout_identity: str | None = Header(None, alias="X-Checkout-Identity"),
):
    identity = _decode_checkout_identity_header(x_checkout_identity)
    if current_user is None and identity is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Inicie sessão ou envie o cabeçalho X-Checkout-Identity.",
        )
    gs = db.get(PhotoCheckoutGroupSession, session_id)
    if gs is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Sessão não encontrada")
    _assert_group_session_access(db, gs, current_user, identity)
    if (gs.mercado_pago_payment_id or "").strip() or (gs.stripe_payment_intent_id or "").strip():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Não é possível cancelar: já existe pagamento iniciado.",
        )
    if gs.status != PhotoCheckoutGroupStatus.PENDING.value:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Sessão não está pendente.",
        )
    gs.status = PhotoCheckoutGroupStatus.CANCELED.value
    db.add(gs)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get(
    "/photo-sessions/{session_id}/poll",
    response_model=PhotoCheckoutSessionPollResponse,
    summary="Estado da sessão de compra (polling após PIX/Stripe, webhook conclui em background)",
)
def poll_photo_checkout_session(session_id: UUID, response: Response, db: Session = Depends(get_db)):
    s = db.get(PhotoCheckoutSession, session_id)
    if s is not None:
        return _poll_photo_checkout_session_by_row(session_id, response, db, s)
    # Compat: sessões multi-álbum reutilizam o mesmo campo checkout_session_id no cliente.
    gs = db.get(PhotoCheckoutGroupSession, session_id)
    return _poll_photo_checkout_group_session_by_row(session_id, response, db, gs)


@router.get(
    "/photo-group-sessions/{session_id}/poll",
    response_model=PhotoCheckoutSessionPollResponse,
    summary="Estado da sessão de compra multi-álbum (polling após PIX/Stripe)",
)
def poll_photo_checkout_group_session(session_id: UUID, response: Response, db: Session = Depends(get_db)):
    s = db.get(PhotoCheckoutGroupSession, session_id)
    return _poll_photo_checkout_group_session_by_row(session_id, response, db, s)


@router.get(
    "/mercadopago/payments/{payment_id}/session-poll",
    response_model=PhotoCheckoutSessionPollResponse,
    summary="Poll pela sessão de checkout associada ao pagamento MP (fallback se o cliente não guardou o UUID da sessão)",
)
def poll_photo_checkout_session_by_mercadopago_payment(
    payment_id: int,
    response: Response,
    db: Session = Depends(get_db),
):
    pid = str(int(payment_id))
    s = (
        db.query(PhotoCheckoutSession)
        .filter(PhotoCheckoutSession.mercado_pago_payment_id == pid)
        .first()
    )
    if s is not None:
        return _poll_photo_checkout_session_by_row(s.id, response, db, s)
    gs = (
        db.query(PhotoCheckoutGroupSession)
        .filter(PhotoCheckoutGroupSession.mercado_pago_payment_id == pid)
        .first()
    )
    if gs is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Sessão não encontrada para este pagamento")
    return _poll_photo_checkout_group_session_by_row(gs.id, response, db, gs)


@router.get(
    "/mercadopago/payments/{payment_id}/group-session-poll",
    response_model=PhotoCheckoutSessionPollResponse,
    summary="Poll pela sessão de checkout multi-álbum associada ao pagamento MP",
)
def poll_photo_checkout_group_session_by_mercadopago_payment(
    payment_id: int,
    response: Response,
    db: Session = Depends(get_db),
):
    pid = str(int(payment_id))
    s = (
        db.query(PhotoCheckoutGroupSession)
        .filter(PhotoCheckoutGroupSession.mercado_pago_payment_id == pid)
        .first()
    )
    if s is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Sessão não encontrada para este pagamento")
    return _poll_photo_checkout_group_session_by_row(s.id, response, db, s)


@router.post(
    "/mercadopago/pix-payment",
    response_model=MercadoPagoPixPaymentResponse,
    summary="Criar pagamento PIX no Mercado Pago (QR + copia e cola)",
)
def create_mercado_pago_pix_payment(
    body: MercadoPagoPixPaymentCreate,
    db: Session = Depends(get_db),
    current_user: User | None = Depends(OptionalUser),
):
    cfg = PaymentRoutingService(db).get_public_config()
    if not cfg.pix.enabled or cfg.pix.provider != "mercado_pago":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="O PIX não está configurado para Mercado Pago no painel (Encaminhamento).",
        )

    creds = MercadoPagoSettingsService(db).get_active_credentials()
    if not creds or not creds.get("access_token"):
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Mercado Pago não está configurado: falta access token (credencial de produção ou teste).",
        )

    ext_ref: str | None = None
    session: PhotoCheckoutSession | None = None
    group_session: PhotoCheckoutGroupSession | None = None
    user_id = current_user.id if current_user is not None else None
    skip_new_group = False

    if body.photo_purchase is not None and body.photo_purchase_group is not None:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Envie apenas um carrinho: photo_purchase ou photo_purchase_group.")
    if body.reuse_group_session_id is not None:
        if body.photo_purchase_group is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="reuse_group_session_id exige photo_purchase_group.",
            )
        if body.photo_purchase is not None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Não combine reuse_group_session_id com photo_purchase.",
            )
        gs0 = db.get(PhotoCheckoutGroupSession, body.reuse_group_session_id)
        if gs0 is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Sessão de grupo não encontrada.")
        if gs0.status != PhotoCheckoutGroupStatus.PENDING.value:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Esta sessão não está pendente.")
        doc_digits = digits_only(body.payer_document)
        dh = document_hash(doc_digits)
        if gs0.customer_email != str(body.payer_email).strip().lower():
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Email não confere com a sessão.")
        if not gs0.payer_document_hash or gs0.payer_document_hash != dh:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Documento não confere com a sessão.")
        if abs(Decimal(str(gs0.expected_total)) - body.transaction_amount) > Decimal("0.02"):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="O total não confere com a sessão salva.",
            )
        items_raw_reuse = [i.model_dump(mode="json") for i in body.photo_purchase_group.items]
        try:
            stored_raw = json.loads(gs0.items_json or "[]")
        except Exception:
            stored_raw = []
        if not isinstance(stored_raw, list) or _group_items_signature(stored_raw) != _group_items_signature(items_raw_reuse):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="O carrinho não confere com a sessão salva.",
            )
        group_session = gs0
        ext_ref = str(gs0.id)
        skip_new_group = True

        mpid_s = (gs0.mercado_pago_payment_id or "").strip()
        if mpid_s:
            try:
                pid = int(mpid_s)
                data = get_mercado_pago_payment(creds["access_token"], pid)
            except ValueError as e:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=friendly_mercado_pago_error(str(e)),
                ) from e
            st = (data.get("status") or "").lower()
            if st in ("approved", "authorized"):
                try_fulfill_mercadopago_payment(db, pid)
                db.commit()
                return MercadoPagoPixPaymentResponse(
                    payment_id=pid,
                    status=st,
                    qr_code="",
                    qr_code_base64="",
                    checkout_session_id=gs0.id,
                )
            if st in ("pending", "in_process", "in_mediation"):
                poi = data.get("point_of_interaction") or {}
                td = poi.get("transaction_data") or {}
                return MercadoPagoPixPaymentResponse(
                    payment_id=pid,
                    status=st,
                    qr_code=td.get("qr_code") or "",
                    qr_code_base64=td.get("qr_code_base64") or "",
                    checkout_session_id=gs0.id,
                )
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Este PIX não está mais pendente. Atualize o carrinho ou inicie um novo pagamento.",
            )

    if body.photo_purchase is not None:
        try:
            items_raw = [i.model_dump(mode="json") for i in body.photo_purchase.items]
            cust_name = body.photo_purchase.customer_name or body.payer_full_name
            session = create_photo_checkout_session(
                db,
                album_id=body.photo_purchase.album_id,
                items_raw=items_raw,
                customer_email=str(body.payer_email),
                customer_name=cust_name,
                user_id=user_id,
                assert_total=body.transaction_amount,
            )
            ext_ref = str(session.id)
        except ValueError as e:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e)) from e
    if body.photo_purchase_group is not None and not skip_new_group:
        try:
            items_raw = [i.model_dump(mode="json") for i in body.photo_purchase_group.items]
            cust_name = body.photo_purchase_group.customer_name or body.payer_full_name
            doc_digits = digits_only(body.payer_document)
            dh = document_hash(doc_digits)
            group_session = create_photo_checkout_group_session(
                db,
                items_raw=items_raw,
                customer_email=str(body.payer_email),
                customer_name=cust_name,
                user_id=user_id,
                assert_total=body.transaction_amount,
            )
            group_session.payer_document_hash = dh
            group_session.payer_document_last4 = doc_digits[-4:] if len(doc_digits) >= 4 else None
            ext_ref = str(group_session.id)
            cancel_duplicate_group_drafts_for_payment(
                db,
                customer_email=str(body.payer_email),
                payer_document_hash=dh,
                items_raw=items_raw,
                keep_session_id=group_session.id,
            )
        except ValueError as e:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e)) from e

    first_name, last_name = split_payer_name(body.payer_full_name)
    id_type, id_number = mercado_pago_identification_from_digits(body.payer_document)

    try:
        raw = create_pix_payment(
            creds["access_token"],
            transaction_amount=body.transaction_amount,
            payer_email=str(body.payer_email),
            payer_first_name=first_name,
            payer_last_name=last_name,
            payer_identification_type=id_type,
            payer_identification_number=id_number,
            description=body.description,
            external_reference=ext_ref,
        )
    except ValueError as e:
        if session is not None:
            db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=friendly_mercado_pago_error(str(e)),
        ) from e

    if session is not None:
        s2 = db.get(PhotoCheckoutSession, session.id)
        if s2 is not None:
            s2.mercado_pago_payment_id = str(int(raw["payment_id"]))
            db.add(s2)
    if group_session is not None:
        s2 = db.get(PhotoCheckoutGroupSession, group_session.id)
        if s2 is not None:
            s2.mercado_pago_payment_id = str(int(raw["payment_id"]))
            db.add(s2)
    db.commit()

    return MercadoPagoPixPaymentResponse(
        payment_id=raw["payment_id"],
        status=raw["status"],
        qr_code=raw["qr_code"],
        qr_code_base64=raw["qr_code_base64"],
        checkout_session_id=session.id if session is not None else (group_session.id if group_session is not None else None),
    )


def _stripe_publishable_key(db: Session) -> str:
    s = StripeSettingsService(db).get_public_response()
    if (s.stripe_mode or "test") == "live":
        return (s.stripe_live_publishable_key or "").strip()
    return (s.stripe_test_publishable_key or "").strip()


@router.post(
    "/stripe/payment-intent",
    response_model=StripePaymentIntentResponse,
    summary="PaymentIntent Stripe (cartão — usa Stripe Elements no front)",
)
def create_stripe_payment_intent_route(
    body: StripePaymentIntentCreate,
    db: Session = Depends(get_db),
    current_user: User | None = Depends(OptionalUser),
):
    cfg = PaymentRoutingService(db).get_public_config()
    if not cfg.card.enabled or cfg.card.provider != "stripe":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="O cartão não está configurado para Stripe no painel (Encaminhamento).",
        )

    pk = _stripe_publishable_key(db)
    if not pk:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Stripe: falta chave publicável no modo activo.",
        )

    creds = StripeSettingsService(db).get_active_credentials()
    if not creds or not creds.get("secret_key"):
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Stripe: falta secret key no modo activo.",
        )

    user_id = current_user.id if current_user is not None else None
    session: PhotoCheckoutSession | None = None
    group_session: PhotoCheckoutGroupSession | None = None
    meta: dict[str, str] = {}
    if body.photo_purchase is not None and body.photo_purchase_group is not None:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Envie apenas um carrinho: photo_purchase ou photo_purchase_group.")
    if body.photo_purchase is not None and body.payer_email:
        try:
            items_raw = [i.model_dump(mode="json") for i in body.photo_purchase.items]
            session = create_photo_checkout_session(
                db,
                album_id=body.photo_purchase.album_id,
                items_raw=items_raw,
                customer_email=str(body.payer_email),
                customer_name=body.photo_purchase.customer_name,
                user_id=user_id,
                assert_total=body.transaction_amount,
            )
            meta["photo_checkout_session_id"] = str(session.id)
        except ValueError as e:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e)) from e
    if body.photo_purchase_group is not None and body.payer_email:
        try:
            items_raw = [i.model_dump(mode="json") for i in body.photo_purchase_group.items]
            group_session = create_photo_checkout_group_session(
                db,
                items_raw=items_raw,
                customer_email=str(body.payer_email),
                customer_name=body.photo_purchase_group.customer_name,
                user_id=user_id,
                assert_total=body.transaction_amount,
            )
            meta["photo_checkout_group_session_id"] = str(group_session.id)
            if body.payer_document:
                doc_digits = digits_only(body.payer_document)
                if len(doc_digits) in (11, 14):
                    group_session.payer_document_hash = document_hash(doc_digits)
                    group_session.payer_document_last4 = doc_digits[-4:] if len(doc_digits) >= 4 else None
                    cancel_duplicate_group_drafts_for_payment(
                        db,
                        customer_email=str(body.payer_email),
                        payer_document_hash=group_session.payer_document_hash,
                        items_raw=items_raw,
                        keep_session_id=group_session.id,
                    )
        except ValueError as e:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e)) from e

    try:
        pi = stripe_create_payment_intent(
            creds["secret_key"],
            transaction_amount=body.transaction_amount,
            receipt_email=str(body.payer_email) if body.payer_email else None,
            metadata=meta if meta else None,
        )
    except ValueError as e:
        if session is not None:
            db.rollback()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e)) from e

    if session is not None and pi.get("payment_intent_id"):
        s2 = db.get(PhotoCheckoutSession, session.id)
        if s2 is not None:
            s2.stripe_payment_intent_id = str(pi["payment_intent_id"])
            db.add(s2)
    if group_session is not None and pi.get("payment_intent_id"):
        s2 = db.get(PhotoCheckoutGroupSession, group_session.id)
        if s2 is not None:
            s2.stripe_payment_intent_id = str(pi["payment_intent_id"])
            db.add(s2)
    db.commit()

    return StripePaymentIntentResponse(
        client_secret=pi["client_secret"],
        payment_intent_id=pi["payment_intent_id"],
        publishable_key=pk,
        checkout_session_id=session.id if session is not None else (group_session.id if group_session is not None else None),
    )


@router.post(
    "/mercadopago/card-payment",
    response_model=MercadoPagoCardPaymentResponse,
    summary="Pagamento com cartão Mercado Pago (token gerado no cliente — Card Brick)",
)
def create_mercado_pago_card_payment_route(
    body: MercadoPagoCardPaymentCreate,
    db: Session = Depends(get_db),
):
    cfg = PaymentRoutingService(db).get_public_config()
    if not cfg.card.enabled or cfg.card.provider != "mercado_pago":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="O cartão não está configurado para Mercado Pago no painel (Encaminhamento).",
        )

    creds = MercadoPagoSettingsService(db).get_active_credentials()
    if not creds or not creds.get("access_token"):
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Mercado Pago não está configurado: falta access token.",
        )

    try:
        raw = mp_create_card_payment(
            creds["access_token"],
            token=body.token,
            transaction_amount=body.transaction_amount,
            payer_email=str(body.payer_email),
            payment_method_id=body.payment_method_id,
            issuer_id=body.issuer_id or "",
            installments=body.installments,
        )
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=friendly_mercado_pago_error(str(e)),
        ) from e

    return MercadoPagoCardPaymentResponse(
        payment_id=raw["payment_id"],
        status=str(raw["status"]),
    )
