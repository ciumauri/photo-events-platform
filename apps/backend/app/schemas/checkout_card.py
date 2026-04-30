"""Checkout com cartão (Stripe PaymentIntent, Mercado Pago token)."""

from decimal import Decimal

from pydantic import BaseModel, EmailStr, Field


class StripePaymentIntentCreate(BaseModel):
    transaction_amount: Decimal = Field(gt=Decimal("0"), description="Valor em BRL")
    payer_email: EmailStr | None = None


class StripePaymentIntentResponse(BaseModel):
    client_secret: str
    payment_intent_id: str
    publishable_key: str


class MercadoPagoCardPaymentCreate(BaseModel):
    token: str = Field(min_length=10)
    issuer_id: str = ""
    payment_method_id: str = Field(min_length=2)
    installments: int = Field(ge=1, le=24)
    transaction_amount: Decimal = Field(gt=Decimal("0"))
    payer_email: EmailStr


class MercadoPagoCardPaymentResponse(BaseModel):
    payment_id: int
    status: str
