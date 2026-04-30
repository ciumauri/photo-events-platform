"""Respostas da API admin — visão financeira (vendas, comissão plataforma, saques)."""

from __future__ import annotations

from datetime import datetime
from decimal import Decimal
from typing import Optional

from pydantic import BaseModel, Field


class AdminFinanceSummaryResponse(BaseModel):
    """Totais globais de pedidos pagos (valor de caixa bruto e repartição)."""

    platform_fee_percent: Decimal = Field(description="Percentagem de comissão sobre o bruto (mesma regra do dashboard)")
    paid_orders_count: int
    total_gross_brl: Decimal = Field(description="Soma dos total_amount dos pedidos PAID")
    total_platform_fee_brl: Decimal = Field(description="Comissão da plataforma (bruto − líquido fotógrafo)")
    total_photographer_net_brl: Decimal = Field(description="Soma do líquido creditável aos fotógrafos")
    by_payment_provider: dict[str, Decimal] = Field(
        default_factory=dict,
        description="Volume bruto por gateway (MERCADO_PAGO, STRIPE, UNKNOWN)",
    )


class AdminSaleRowResponse(BaseModel):
    order_id: str
    created_at: datetime
    gross_amount_brl: Decimal
    platform_fee_brl: Decimal
    photographer_net_brl: Decimal
    payment_provider: Optional[str] = None
    mercado_pago_payment_id: Optional[str] = None
    stripe_payment_intent_id: Optional[str] = None
    album_id: str
    album_name: str
    photographer_id: str
    photographer_email: str
    customer_email: Optional[str] = None


class AdminSalesListResponse(BaseModel):
    items: list[AdminSaleRowResponse]
    total: int
    skip: int
    limit: int


class AdminWithdrawalRowResponse(BaseModel):
    """Registo de débito na carteira (saída para o fotógrafo)."""

    id: str
    created_at: datetime
    amount_brl: Decimal
    album_id: str
    album_name: str
    photographer_id: str
    photographer_email: str
    reference_id: Optional[str] = Field(None, description="ID de referência interno, se existir")


class AdminWithdrawalsListResponse(BaseModel):
    items: list[AdminWithdrawalRowResponse]
    total: int
    skip: int
    limit: int
