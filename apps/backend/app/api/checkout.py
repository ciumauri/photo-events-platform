"""
Configuração pública de checkout (encaminhamento, chaves publicáveis). Sem autenticação.
"""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.schemas.checkout_config import PublicCheckoutConfigResponse
from app.schemas.checkout_pix import MercadoPagoPixPaymentCreate, MercadoPagoPixPaymentResponse
from app.schemas.checkout_card import (
    StripePaymentIntentCreate,
    StripePaymentIntentResponse,
    MercadoPagoCardPaymentCreate,
    MercadoPagoCardPaymentResponse,
)
from app.services.mercado_pago_settings_service import MercadoPagoSettingsService
from app.services.mercado_pago_pix_service import create_pix_payment
from app.services.mercado_pago_card_service import create_card_payment as mp_create_card_payment
from app.services.payment_routing_service import PaymentRoutingService
from app.services.stripe_settings_service import StripeSettingsService
from app.services.stripe_payment_intent_service import create_payment_intent as stripe_create_payment_intent
from app.services.mercado_pago_user_messages import friendly_mercado_pago_error

router = APIRouter(prefix="/api/checkout", tags=["checkout"])


@router.get(
    "/payment-config",
    response_model=PublicCheckoutConfigResponse,
    summary="Config de pagamento para o checkout (chaves + encaminhamento)",
)
def get_payment_config(db: Session = Depends(get_db)):
    return PaymentRoutingService(db).get_public_config()


@router.post(
    "/mercadopago/pix-payment",
    response_model=MercadoPagoPixPaymentResponse,
    summary="Criar pagamento PIX no Mercado Pago (QR + copia e cola)",
)
def create_mercado_pago_pix_payment(
    body: MercadoPagoPixPaymentCreate,
    db: Session = Depends(get_db),
):
    """
    Exige encaminhamento PIX → Mercado Pago e access token configurado.
    Usa o modo de credenciais activo (produção / teste) do painel Gateways.
    """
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

    try:
        raw = create_pix_payment(
            creds["access_token"],
            transaction_amount=body.transaction_amount,
            payer_email=str(body.payer_email),
            description=body.description,
        )
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=friendly_mercado_pago_error(str(e)),
        ) from e

    return MercadoPagoPixPaymentResponse(
        payment_id=raw["payment_id"],
        status=raw["status"],
        qr_code=raw["qr_code"],
        qr_code_base64=raw["qr_code_base64"],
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

    try:
        pi = stripe_create_payment_intent(
            creds["secret_key"],
            transaction_amount=body.transaction_amount,
            receipt_email=str(body.payer_email) if body.payer_email else None,
        )
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e)) from e

    return StripePaymentIntentResponse(
        client_secret=pi["client_secret"],
        payment_intent_id=pi["payment_intent_id"],
        publishable_key=pk,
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
