"""Rascunho de compra (fotos) ligado a pagamento MP/Stripe e external_reference (webhook)."""

import os
import uuid
from enum import Enum

from sqlalchemy import Column, DateTime, ForeignKey, Numeric, String, Text, func
from sqlalchemy.dialects.postgresql import UUID as PG_UUID
from sqlalchemy.orm import relationship

from app.core.database import Base
from app.core.db_compat import CompatUUID


def _use_sqlite():
    return "sqlite" in (os.environ.get("DATABASE_URL") or "").lower()


class PhotoCheckoutStatus(str, Enum):
    PENDING = "PENDING"
    FULFILLED = "FULFILLED"


class PhotoCheckoutSession(Base):
    __tablename__ = "photo_checkout_sessions"

    id = Column(
        PG_UUID(as_uuid=True) if not _use_sqlite() else CompatUUID(),
        primary_key=True,
        default=uuid.uuid4,
    )
    customer_email = Column(String(256), nullable=False)
    customer_name = Column(String(200), nullable=True)
    user_id = Column(
        PG_UUID(as_uuid=True) if not _use_sqlite() else CompatUUID(),
        ForeignKey("users.id"),
        nullable=True,
    )
    album_id = Column(
        PG_UUID(as_uuid=True) if not _use_sqlite() else CompatUUID(),
        ForeignKey("albums.id"),
        nullable=False,
    )
    items_json = Column(Text, nullable=False)
    expected_total = Column(Numeric(10, 2), nullable=False)
    mercado_pago_payment_id = Column(String(32), nullable=True, unique=True, index=True)
    stripe_payment_intent_id = Column(String(100), nullable=True, unique=True, index=True)
    order_id = Column(
        PG_UUID(as_uuid=True) if not _use_sqlite() else CompatUUID(),
        ForeignKey("orders.id"),
        nullable=True,
    )
    status = Column(String(20), nullable=False, default=PhotoCheckoutStatus.PENDING.value)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    user = relationship("User", foreign_keys=[user_id])
    order = relationship("Order", foreign_keys=[order_id])
