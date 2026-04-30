"""Rotas admin: visão financeira (caixa, comissão, vendas, saques)."""

from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.api.dependencies import require_role
from app.models.album import Album
from app.models.user import User
from app.schemas.admin_finance import (
    AdminFinanceSummaryResponse,
    AdminSalesListResponse,
    AdminSaleRowResponse,
    AdminWithdrawalsListResponse,
    AdminWithdrawalRowResponse,
)
from app.schemas.withdrawal import (
    AdminWithdrawalPatch,
    AdminWithdrawalRequestItem,
    AdminWithdrawalRequestList,
)
from app.services import admin_finance_service
from app.services.withdrawal_service import admin_list_withdrawal_requests, admin_set_withdrawal_status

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


@router.get(
    "/withdrawal-requests",
    response_model=AdminWithdrawalRequestList,
    summary="Pedidos de saque PIX (pendentes e histórico)",
)
def admin_list_withdrawal_requests_route(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    status: str | None = Query(None, description="PENDING, PAID ou REJECTED"),
    db: Session = Depends(get_db),
    _admin: User = Depends(require_role(["ADMIN"])),
):
    items_raw, total = admin_list_withdrawal_requests(db, skip=skip, limit=limit, status_filter=status)
    items = [AdminWithdrawalRequestItem.model_validate(row) for row in items_raw]
    return AdminWithdrawalRequestList(items=items, total=total, skip=skip, limit=limit)


@router.patch(
    "/withdrawal-requests/{request_id}",
    response_model=AdminWithdrawalRequestItem,
    summary="Marcar saque como pago ou recusado",
)
def admin_patch_withdrawal_request(
    request_id: UUID,
    body: AdminWithdrawalPatch,
    db: Session = Depends(get_db),
    _admin: User = Depends(require_role(["ADMIN"])),
):
    try:
        wr = admin_set_withdrawal_status(
            db,
            request_id=request_id,
            new_status=body.status,
            admin_notes=body.admin_notes,
        )
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e)) from e
    u = db.get(User, wr.user_id)
    al = db.get(Album, wr.album_id)
    return AdminWithdrawalRequestItem(
        id=wr.id,
        user_id=wr.user_id,
        photographer_email=u.email if u else "",
        album_id=wr.album_id,
        album_name=al.name if al else "",
        amount_brl=wr.amount_brl,
        pix_key_snapshot=wr.pix_key_snapshot,
        pix_key_type_snapshot=wr.pix_key_type_snapshot,
        account_holder_snapshot=wr.account_holder_snapshot,
        status=wr.status,
        admin_notes=wr.admin_notes,
        created_at=wr.created_at,
        processed_at=wr.processed_at,
    )
