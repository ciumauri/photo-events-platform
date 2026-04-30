"""Pedidos de saque (PIX) do fotógrafo para análise/repasse pela plataforma."""

from __future__ import annotations

import enum
import uuid

from sqlalchemy import Column, DateTime, ForeignKey, Numeric, String
from sqlalchemy.dialects.postgresql import UUID as PG_UUID
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func

from app.core.database import Base
from app.core.db_compat import CompatUUID

import os


def _use_sqlite():
    return "sqlite" in (os.environ.get("DATABASE_URL") or "").lower()


class WithdrawalRequestStatus(str, enum.Enum):
    PENDING = "PENDING"
    PAID = "PAID"
    REJECTED = "REJECTED"


class WithdrawalRequest(Base):
    __tablename__ = "withdrawal_requests"

    id = Column(
        PG_UUID(as_uuid=True) if not _use_sqlite() else CompatUUID(),
        primary_key=True,
        default=uuid.uuid4,
    )
    user_id = Column(
        PG_UUID(as_uuid=True) if not _use_sqlite() else CompatUUID(),
        ForeignKey("users.id"),
        nullable=False,
    )
    album_id = Column(
        PG_UUID(as_uuid=True) if not _use_sqlite() else CompatUUID(),
        ForeignKey("albums.id"),
        nullable=False,
    )
    amount_brl = Column(Numeric(12, 2), nullable=False)
    pix_key_snapshot = Column(String(255), nullable=False)
    pix_key_type_snapshot = Column(String(32), nullable=True)
    account_holder_snapshot = Column(String(200), nullable=True)
    status = Column(String(20), nullable=False, default=WithdrawalRequestStatus.PENDING.value)
    admin_notes = Column(String(500), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    processed_at = Column(DateTime(timezone=True), nullable=True)

    user = relationship("User", backref="withdrawal_requests")
    album = relationship("Album", backref="withdrawal_requests")
