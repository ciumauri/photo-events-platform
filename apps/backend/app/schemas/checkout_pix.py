"""Pedido de PIX via API Mercado Pago (checkout público)."""

from decimal import Decimal
from typing import Optional
from uuid import UUID

from pydantic import BaseModel, EmailStr, Field, field_validator

from app.schemas.photo_purchase_draft import PhotoPurchaseDraft
from app.schemas.photo_purchase_group_draft import PhotoPurchaseGroupDraft
from app.utils.br_documents import parse_cpf_or_cnpj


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
        description="CPF ou CNPJ válido (dígitos verificadores), com ou sem máscara.",
    )
    description: str | None = Field(None, max_length=240)
    # Se enviado, cria session para webhook: external_reference = id da session.
    photo_purchase: Optional[PhotoPurchaseDraft] = None
    # Se enviado, cria sessão multi-álbum: external_reference = id da sessão.
    photo_purchase_group: Optional[PhotoPurchaseGroupDraft] = None
    # Reutiliza sessão de grupo existente (evita duplicar PIX ao retomar do checkout).
    reuse_group_session_id: Optional[UUID] = None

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
        _kind, digits = parse_cpf_or_cnpj(v or "")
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
