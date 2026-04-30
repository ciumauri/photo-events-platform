from pydantic import BaseModel, EmailStr
from uuid import UUID
from datetime import datetime
from decimal import Decimal
from typing import Optional, List, Literal
from app.models.order import OrderStatus, PaymentProvider


class OrderItemCreate(BaseModel):
    photo_id: UUID
    price: Decimal


class OrderCreate(BaseModel):
    """Schema para criar pedido (requer autenticação)"""

    album_id: UUID
    items: List[OrderItemCreate]
    """pix ou cartão — o gateway efectivo (Stripe, Mercado Pago) vem da configuração admin de encaminhamento."""
    payment_method: Literal["pix", "card"]
    """Id do pagamento no Mercado Pago (após aprovação), obrigatório quando o encaminhamento aponta para o MP."""
    mercado_pago_payment_id: Optional[int] = None
    """PaymentIntent id (pi_...), obrigatório quando o encaminhamento do cartão é Stripe."""
    stripe_payment_intent_id: Optional[str] = None


class GuestOrderCreate(BaseModel):
    """Schema para criar pedido como convidado (não requer autenticação)"""

    album_id: UUID
    customer_email: EmailStr
    customer_name: Optional[str] = None
    items: List[OrderItemCreate]
    payment_method: Literal["pix", "card"]
    mercado_pago_payment_id: Optional[int] = None
    stripe_payment_intent_id: Optional[str] = None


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
    album_id: UUID
    total_amount: Decimal
    status: OrderStatus
    payment_provider: Optional[PaymentProvider] = None
    created_at: datetime
    items: List[OrderItemResponse] = []

    class Config:
        from_attributes = True


class GuestSessionUser(BaseModel):
    """Mesmo formato mínimo que /api/auth/login para o cliente persistir sessão."""

    id: UUID
    email: str
    role: str
    plan: Optional[str] = None
    slug: Optional[str] = None


class GuestOrderCheckoutResponse(OrderResponse):
    """Resposta de checkout convidado: pedido + tokens para download imediato (pagou = liberou)."""

    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    is_new_user: bool
    user: GuestSessionUser

    class Config:
        from_attributes = True
