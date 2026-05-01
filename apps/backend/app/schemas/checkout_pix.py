"""Pedido de PIX via API Mercado Pago (checkout público)."""

import re
from decimal import Decimal
from typing import Optional, Tuple
from uuid import UUID

from pydantic import BaseModel, EmailStr, Field, field_validator

from app.schemas.photo_purchase_draft import PhotoPurchaseDraft


def split_payer_name_for_mp(full_name: str) -> Tuple[str, str]:
    """Mercado Pago exige first_name e last_name; um só nome usa '.' no sobrenome."""
    parts = (full_name or "").strip().split()
    if not parts:
        return "Cliente", "."
    if len(parts) == 1:
        return (parts[0][:40], ".")
    return (parts[0][:40], " ".join(parts[1:])[:40])


def mercado_pago_identification_from_digits(digits: str) -> tuple[str, str]:
    """Devolve (type, number) com type CPF ou CNPJ."""
    if len(digits) == 14:
        return ("CNPJ", digits)
    return ("CPF", digits)


class MercadoPagoPixPaymentCreate(BaseModel):
    transaction_amount: Decimal = Field(gt=Decimal("0"), description="Valor em BRL")
    payer_email: EmailStr
    payer_full_name: str = Field(
        min_length=2,
        max_length=200,
        description="Nome completo do pagador (obrigatório para qualidade da integração MP).",
    )
    payer_document: str = Field(
        min_length=11,
        max_length=20,
        description="CPF (11 dígitos) ou CNPJ (14), com ou sem máscara.",
    )
    description: str | None = Field(None, max_length=240)
    """Se enviado, cria session para webhook: external_reference = id da session."""
    photo_purchase: Optional[PhotoPurchaseDraft] = None

    @field_validator("payer_full_name")
    @classmethod
    def strip_name(cls, v: str) -> str:
        s = (v or "").strip()
        if len(s) < 2:
            raise ValueError("Informe o nome completo do pagador.")
        return s

    @field_validator("payer_document")
    @classmethod
    def normalize_document(cls, v: str) -> str:
        digits = re.sub(r"\D", "", (v or "").strip())
        if len(digits) not in (11, 14):
            raise ValueError("CPF deve ter 11 dígitos ou CNPJ 14 dígitos.")
        return digits


class MercadoPagoPixPaymentResponse(BaseModel):
    payment_id: int
    status: str
    qr_code: str = ""
    """Copia e cola EMV."""
    qr_code_base64: str = ""
    """Imagem do QR em base64 (sem prefixo data:)."""
    checkout_session_id: Optional[UUID] = None
    """Presente quando `photo_purchase` foi enviado — usar em polling e webhooks automáticos."""

