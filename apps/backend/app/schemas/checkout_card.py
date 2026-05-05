"""Checkout com cartão (Stripe PaymentIntent, Mercado Pago token)."""

from decimal import Decimal
from typing import Optional
from uuid import UUID

from pydantic import BaseModel, EmailStr, Field

from app.schemas.photo_purchase_draft import PhotoPurchaseDraft
from app.schemas.photo_purchase_group_draft import PhotoPurchaseGroupDraft


class StripePaymentIntentCreate(BaseModel):
    transaction_amount: Decimal = Field(gt=Decimal("0"), description="Valor em BRL")
    payer_email: EmailStr | None = None
    """Opcional: hash do documento na sessão multi-álbum (alinhado ao PIX)."""
    payer_document: str | None = Field(None, min_length=11, max_length=20)
    """Metadado no PaymentIntent (webhook Stripe) para concluir pedido automaticamente."""
    photo_purchase: Optional[PhotoPurchaseDraft] = None
    """Se enviado, cria sessão multi-álbum (metadata do PI) para concluir automaticamente."""
    photo_purchase_group: Optional[PhotoPurchaseGroupDraft] = None


class StripePaymentIntentResponse(BaseModel):
    client_secret: str
    payment_intent_id: str
    publishable_key: str
    checkout_session_id: Optional[UUID] = None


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
