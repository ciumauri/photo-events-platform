"""
Confirmação reais com gateways antes de criar pedido pago: bloqueia clique a seco
sem comprovativo (id de pagamento aprovado no MP/Stripe).
"""

from __future__ import annotations

from decimal import Decimal
from typing import Union

from sqlalchemy.orm import Session

from app.models.order import Order, PaymentProvider
from app.schemas.order import OrderCreate, GuestOrderCreate
from app.services.mercado_pago_payment_verify import verify_mercado_pago_payment_for_order
from app.services.mercado_pago_settings_service import MercadoPagoSettingsService
from app.services.stripe_payment_intent_verify import verify_stripe_payment_intent_for_order
from app.services.stripe_settings_service import StripeSettingsService


def ensure_gateway_before_order_creates_paid(
    db: Session,
    *,
    order_data: Union[OrderCreate, GuestOrderCreate],
    total: Decimal,
    pay_provider: PaymentProvider,
) -> None:
    method = order_data.payment_method
    if pay_provider == PaymentProvider.MERCADO_PAGO:
        pid = order_data.mercado_pago_payment_id
        if pid is None:
            raise ValueError(
                "Falta o comprovativo do pagamento (Mercado Pago). Só conclua o pedido após o PIX ou o cartão "
                "terem sido processados; o comprovativo vem do próprio pagamento (não basta abrir o QR code)."
            )
        sid = str(int(pid))
        ex = db.query(Order).filter(Order.mercado_pago_payment_id == sid).first()
        if ex is not None:
            raise ValueError("Este comprovativo Mercado Pago já foi usado noutro pedido.")
        creds = MercadoPagoSettingsService(db).get_active_credentials()
        if not creds or not creds.get("access_token"):
            raise ValueError("Mercado Pago não está configurado no servidor.")
        verify_mercado_pago_payment_for_order(
            creds["access_token"],
            int(pid),
            total,
            is_pix=(method == "pix"),
        )
        return
    if pay_provider == PaymentProvider.STRIPE:
        if method == "pix":
            raise ValueError(
                "A confirmação automática do PIX com Stripe não está ativa. No painel (Encaminhamento), "
                "defina o PIX para o Mercado Pago ou pague com cartão."
            )
        pi = order_data.stripe_payment_intent_id
        pistr = (str(pi or "").strip())
        if not pistr:
            raise ValueError("Falta o identificador do pagamento (Stripe). Conclua o cartão no teu banco/Stripe e tente de novo.")
        ex = db.query(Order).filter(Order.stripe_payment_intent_id == pistr).first()
        if ex is not None:
            raise ValueError("Este pagamento Stripe já foi usado noutro pedido.")
        s = StripeSettingsService(db).get_active_credentials()
        if not s or not s.get("secret_key"):
            raise ValueError("Stripe não está configurada no servidor.")
        verify_stripe_payment_intent_for_order(s["secret_key"], pistr, total)
        return
    raise ValueError("Provedor de pagamento não suportado.")

