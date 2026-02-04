"""Schemas para API do dashboard do fotógrafo."""
from datetime import datetime
from decimal import Decimal
from uuid import UUID
from pydantic import BaseModel
from typing import Optional


class RecentSaleResponse(BaseModel):
    id: str  # order_id
    photo_id: Optional[str] = None
    album_name: str
    amount: Decimal
    date: datetime
    customer_name: Optional[str] = None


class DashboardStatsResponse(BaseModel):
    total_albums: int
    total_photos: int
    total_sales: int
    total_revenue: Decimal
    pending_withdrawal: Decimal
    recent_sales: list[RecentSaleResponse]


class AlbumBalanceResponse(BaseModel):
    album_id: str
    album_name: str
    total_sales: Decimal
    pending_amount: Decimal
    available_amount: Decimal
    withdrawn_amount: Decimal


class DashboardWalletResponse(BaseModel):
    photographer_id: str
    total_balance: Decimal
    available_balance: Decimal
    pending_balance: Decimal
    albums: list[AlbumBalanceResponse]
