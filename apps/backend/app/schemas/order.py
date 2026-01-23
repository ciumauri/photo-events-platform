from pydantic import BaseModel, EmailStr
from uuid import UUID
from datetime import datetime
from decimal import Decimal
from typing import Optional, List
from app.models.order import OrderStatus, PaymentProvider


class OrderItemCreate(BaseModel):
    photo_id: UUID
    price: Decimal


class OrderCreate(BaseModel):
    """Schema para criar pedido (requer autenticação)"""
    event_id: UUID
    items: List[OrderItemCreate]
    payment_provider: Optional[PaymentProvider] = None


class GuestOrderCreate(BaseModel):
    """Schema para criar pedido como convidado (não requer autenticação)"""
    event_id: UUID
    customer_email: EmailStr
    customer_name: Optional[str] = None
    items: List[OrderItemCreate]
    payment_provider: Optional[PaymentProvider] = None


class OrderItemResponse(BaseModel):
    id: UUID
    photo_id: UUID
    price: Decimal

    class Config:
        from_attributes = True


class OrderResponse(BaseModel):
    id: UUID
    user_id: Optional[UUID] = None
    customer_email: Optional[str] = None
    event_id: UUID
    total_amount: Decimal
    status: OrderStatus
    payment_provider: Optional[PaymentProvider] = None
    created_at: datetime
    items: List[OrderItemResponse] = []

    class Config:
        from_attributes = True
