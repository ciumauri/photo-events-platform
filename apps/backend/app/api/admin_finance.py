"""Rotas admin: visão financeira (caixa, comissão, vendas, saques)."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.api.dependencies import require_role
from app.models.user import User
from app.schemas.admin_finance import (
    AdminFinanceSummaryResponse,
    AdminSalesListResponse,
    AdminSaleRowResponse,
    AdminWithdrawalsListResponse,
    AdminWithdrawalRowResponse,
)
from app.services import admin_finance_service

router = APIRouter(prefix="/finance", tags=["admin"])


@router.get("/summary", response_model=AdminFinanceSummaryResponse, summary="Totais de caixa e comissão (pedidos pagos)")
def admin_finance_summary(
    db: Session = Depends(get_db),
    _admin: User = Depends(require_role(["ADMIN"])),
):
    """
    Valor bruto pago pelos clientes, comissão acumulada da plataforma (mesma regra `PLATFORM_FEE_PERCENT`)
    e líquido total dos fotógrafos; volume por gateway.
    """
    data = admin_finance_service.finance_summary(db)
    return AdminFinanceSummaryResponse(**data)


@router.get("/sales", response_model=AdminSalesListResponse, summary="Lista paginada de vendas (pedidos PAID)")
def admin_finance_sales(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    search: str | None = Query(None, description="Álbum, email fotógrafo/cliente ou UUID do pedido"),
    db: Session = Depends(get_db),
    _admin: User = Depends(require_role(["ADMIN"])),
):
    items_raw, total = admin_finance_service.list_paid_sales(db, skip=skip, limit=limit, search=search)
    items = [AdminSaleRowResponse(**row) for row in items_raw]
    return AdminSalesListResponse(items=items, total=total, skip=skip, limit=limit)


@router.get("/withdrawals", response_model=AdminWithdrawalsListResponse, summary="Histórico de saques (débitos na carteira)")
def admin_finance_withdrawals(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    db: Session = Depends(get_db),
    _admin: User = Depends(require_role(["ADMIN"])),
):
    """
    Lista débitos registados em `wallet_transactions` (tipo DEBIT).
    Enquanto o fluxo de «Solicitar saque» não gravar movimentos, esta lista pode estar vazia.
    """
    items_raw, total = admin_finance_service.list_withdrawals(db, skip=skip, limit=limit)
    items = [AdminWithdrawalRowResponse(**row) for row in items_raw]
    return AdminWithdrawalsListResponse(items=items, total=total, skip=skip, limit=limit)
