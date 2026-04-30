"""Pedidos de saque e dados PIX no perfil."""

from datetime import datetime
from decimal import Decimal
from typing import Literal, Optional
from uuid import UUID

from pydantic import BaseModel, Field, field_validator


class UserPayoutProfileUpdate(BaseModel):
    """Cadastro de chave PIX para receber repasses (fotógrafo)."""

    payout_pix_key: Optional[str] = Field(None, max_length=255)
    payout_pix_key_type: Optional[
        Literal["email", "cpf", "cnpj", "phone", "random"]
    ] = None
    payout_account_holder: Optional[str] = Field(None, max_length=200)

    @field_validator("payout_pix_key", "payout_account_holder")
    @classmethod
    def strip_opt(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        s = v.strip()
        return s if s else None


class WithdrawalCreate(BaseModel):
    album_id: UUID
    amount_brl: Decimal = Field(gt=Decimal("0"))
    pix_key: Optional[str] = Field(None, max_length=255)
    pix_key_type: Optional[Literal["email", "cpf", "cnpj", "phone", "random"]] = None
    account_holder: Optional[str] = Field(None, max_length=200)

    @field_validator("pix_key", "account_holder")
    @classmethod
    def strip_opt(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        s = v.strip()
        return s if s else None


class WithdrawalRequestResponse(BaseModel):
    id: UUID
    album_id: UUID
    amount_brl: Decimal
    status: str
    pix_key_snapshot: str
    created_at: datetime

    class Config:
        from_attributes = True


class AdminWithdrawalRequestItem(BaseModel):
    id: UUID
    user_id: UUID
    photographer_email: str
    album_id: UUID
    album_name: str
    amount_brl: Decimal
    pix_key_snapshot: str
    pix_key_type_snapshot: Optional[str]
    account_holder_snapshot: Optional[str]
    status: str
    admin_notes: Optional[str]
    created_at: datetime
    processed_at: Optional[datetime] = None


class AdminWithdrawalRequestList(BaseModel):
    items: list[AdminWithdrawalRequestItem]
    total: int
    skip: int
    limit: int


class AdminWithdrawalPatch(BaseModel):
    status: Literal["PAID", "REJECTED"]
    admin_notes: Optional[str] = Field(None, max_length=500)
