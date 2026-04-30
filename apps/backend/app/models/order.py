from sqlalchemy import Column, String, DateTime, ForeignKey, Numeric, Enum as SQLEnum
from sqlalchemy.dialects.postgresql import UUID as PG_UUID
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
import uuid
import enum
import os

from app.core.database import Base
from app.core.db_compat import CompatUUID


def _use_sqlite():
    return "sqlite" in (os.environ.get("DATABASE_URL") or "").lower()


class OrderStatus(str, enum.Enum):
    PENDING = "PENDING"
    PAID = "PAID"
    CANCELED = "CANCELED"


class PaymentProvider(str, enum.Enum):
    MERCADO_PAGO = "MERCADO_PAGO"
    STRIPE = "STRIPE"
    PAGAR_ME = "PAGAR_ME"


class Order(Base):
    __tablename__ = "orders"

    id = Column(
        PG_UUID(as_uuid=True) if not _use_sqlite() else CompatUUID(),
        primary_key=True,
        default=uuid.uuid4,
    )
    user_id = Column(
        PG_UUID(as_uuid=True) if not _use_sqlite() else CompatUUID(),
        ForeignKey("users.id"),
        nullable=True,
    )  # Nullable para guest checkout
    customer_email = Column(String, nullable=True)  # Email para guest checkout
    album_id = Column(
        PG_UUID(as_uuid=True) if not _use_sqlite() else CompatUUID(),
        ForeignKey("albums.id"),
        nullable=False,
    )
    total_amount = Column(Numeric(10, 2), nullable=False)
    status = Column(
        SQLEnum(OrderStatus, create_type=_use_sqlite()),
        nullable=False,
        default=OrderStatus.PENDING,
    )
    payment_provider = Column(
        SQLEnum(PaymentProvider, create_type=_use_sqlite()),
        nullable=True,
    )
    # Comprovativos de gateway (evita reutilizar o mesmo id em dois pedidos; confirmação vinda do MP/Stripe)
    mercado_pago_payment_id = Column(String(32), nullable=True, unique=True)
    stripe_payment_intent_id = Column(String(100), nullable=True, unique=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    # Relationships
    user = relationship("User", backref="orders")
    album = relationship("Album", backref="orders")
    items = relationship("OrderItem", back_populates="order", cascade="all, delete-orphan")


class OrderItem(Base):
    __tablename__ = "order_items"

    id = Column(
        PG_UUID(as_uuid=True) if not _use_sqlite() else CompatUUID(),
        primary_key=True,
        default=uuid.uuid4,
    )
    order_id = Column(
        PG_UUID(as_uuid=True) if not _use_sqlite() else CompatUUID(),
        ForeignKey("orders.id"),
        nullable=False,
    )
    photo_id = Column(
        PG_UUID(as_uuid=True) if not _use_sqlite() else CompatUUID(),
        ForeignKey("photos.id"),
        nullable=False,
    )
    price = Column(Numeric(10, 2), nullable=False)

    # Relationships
    order = relationship("Order", back_populates="items")
    photo = relationship("Photo", back_populates="order_items")
