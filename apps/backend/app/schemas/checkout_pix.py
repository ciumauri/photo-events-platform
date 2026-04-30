"""Pedido de PIX via API Mercado Pago (checkout público)."""

from decimal import Decimal
from typing import Optional
from uuid import UUID

from pydantic import BaseModel, EmailStr, Field

from app.schemas.photo_purchase_draft import PhotoPurchaseDraft


class MercadoPagoPixPaymentCreate(BaseModel):
    transaction_amount: Decimal = Field(gt=Decimal("0"), description="Valor em BRL")
    payer_email: EmailStr
    description: str | None = Field(None, max_length=240)
    """Se enviado, cria session para webhook: external_reference = id da session."""
    photo_purchase: Optional[PhotoPurchaseDraft] = None


class MercadoPagoPixPaymentResponse(BaseModel):
    payment_id: int
    status: str
    qr_code: str = ""
    """Copia e cola EMV."""
    qr_code_base64: str = ""
    """Imagem do QR em base64 (sem prefixo data:)."""
    checkout_session_id: Optional[UUID] = None
    """Presente quando `photo_purchase` foi enviado — usar em polling e webhooks automáticos."""

