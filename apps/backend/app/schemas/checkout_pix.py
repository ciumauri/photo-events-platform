"""Pedido de PIX via API Mercado Pago (checkout público)."""

from decimal import Decimal

from pydantic import BaseModel, EmailStr, Field


class MercadoPagoPixPaymentCreate(BaseModel):
    transaction_amount: Decimal = Field(gt=Decimal("0"), description="Valor em BRL")
    payer_email: EmailStr
    description: str | None = Field(None, max_length=240)


class MercadoPagoPixPaymentResponse(BaseModel):
    payment_id: int
    status: str
    qr_code: str = ""
    """Copia e cola EMV."""
    qr_code_base64: str = ""
    """Imagem do QR em base64 (sem prefixo data:)."""

