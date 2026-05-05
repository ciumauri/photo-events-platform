"""
Configuração pública de checkout (encaminhamento, chaves publicáveis) + sessão para webhooks.
"""

from __future__ import annotations

import json
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Response, status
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
from app.schemas.checkout_pix import MercadoPagoPixPaymentCreate, MercadoPagoPixPaymentResponse
from app.utils.br_documents import mercado_pago_identification_from_digits, split_payer_name
from app.schemas.photo_checkout_session_poll import PhotoCheckoutSessionPollResponse
from app.services.mercado_pago_card_service import create_card_payment as mp_create_card_payment
from app.services.mercado_pago_pix_service import create_pix_payment
from app.services.mercado_pago_settings_service import MercadoPagoSettingsService
from app.services.mercado_pago_user_messages import friendly_mercado_pago_error
from app.services.payment_routing_service import PaymentRoutingService
from app.services.photo_checkout_fulfillment import (
    create_photo_checkout_session,
    create_photo_checkout_group_session,
    try_fulfill_mercadopago_payment,
    try_fulfill_stripe_payment_intent,
)
from app.services.stripe_payment_intent_service import create_payment_intent as stripe_create_payment_intent
from app.services.stripe_settings_service import StripeSettingsService
from app.services.guest_checkout_tokens import build_guest_session_tokens

router = APIRouter(prefix="/api/checkout", tags=["checkout"])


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
    if body.photo_purchase is not None and body.photo_purchase_group is not None:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Envie apenas um carrinho: photo_purchase ou photo_purchase_group.")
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
    if body.photo_purchase_group is not None:
        try:
            items_raw = [i.model_dump(mode="json") for i in body.photo_purchase_group.items]
            cust_name = body.photo_purchase_group.customer_name or body.payer_full_name
            group_session = create_photo_checkout_group_session(
                db,
                items_raw=items_raw,
                customer_email=str(body.payer_email),
                customer_name=cust_name,
                user_id=user_id,
                assert_total=body.transaction_amount,
            )
            ext_ref = str(group_session.id)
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
