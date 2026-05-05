"""Rascunho de checkout multi-álbum (retenção) e respostas de listagem/retomada."""

from __future__ import annotations

from datetime import datetime
from decimal import Decimal
from typing import List
from uuid import UUID

from pydantic import BaseModel, EmailStr, Field, field_validator

from app.schemas.photo_purchase_group_draft import PhotoGroupItemDraft, PhotoPurchaseGroupDraft
from app.utils.br_documents import parse_cpf_or_cnpj


class GroupCheckoutDraftUpsert(BaseModel):
    payer_email: EmailStr
    payer_document: str = Field(min_length=11, max_length=20)
    customer_name: str | None = None
    transaction_amount: Decimal = Field(gt=Decimal("0"))
    photo_purchase_group: PhotoPurchaseGroupDraft

    @field_validator("payer_document")
    @classmethod
    def normalize_document(cls, v: str) -> str:
        _kind, digits = parse_cpf_or_cnpj(v or "")
        return digits


class GroupCheckoutDraftUpsertResponse(BaseModel):
    checkout_group_session_id: UUID
    identity_token: str
    expected_total: Decimal


class GroupSessionListItem(BaseModel):
    id: UUID
    status: str
    expected_total: Decimal
    created_at: datetime
    item_count: int
    album_ids: List[UUID]
    has_open_payment: bool
    customer_email: str
    customer_name: str | None = None


class GroupSessionResumeResponse(BaseModel):
    id: UUID
    status: str
    customer_email: str
    customer_name: str | None = None
    expected_total: Decimal
    items: List[PhotoGroupItemDraft]
    mercado_pago_payment_id: str | None = None
    stripe_payment_intent_id: str | None = None
