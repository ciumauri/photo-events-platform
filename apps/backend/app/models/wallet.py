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


class TransactionType(str, enum.Enum):
    CREDIT = "CREDIT"
    DEBIT = "DEBIT"


class Wallet(Base):
    __tablename__ = "wallets"

    id = Column(
        PG_UUID(as_uuid=True) if not _use_sqlite() else CompatUUID(),
        primary_key=True,
        default=uuid.uuid4,
    )
    owner_id = Column(
        PG_UUID(as_uuid=True) if not _use_sqlite() else CompatUUID(),
        ForeignKey("users.id"),
        unique=True,
        nullable=False,
    )

    # Relationships
    owner = relationship("User", backref="wallet", uselist=False)
    album_balances = relationship("WalletAlbumBalance", back_populates="wallet", cascade="all, delete-orphan")
    transactions = relationship("WalletTransaction", back_populates="wallet", cascade="all, delete-orphan")


class WalletAlbumBalance(Base):
    __tablename__ = "wallet_album_balances"

    id = Column(
        PG_UUID(as_uuid=True) if not _use_sqlite() else CompatUUID(),
        primary_key=True,
        default=uuid.uuid4,
    )
    wallet_id = Column(
        PG_UUID(as_uuid=True) if not _use_sqlite() else CompatUUID(),
        ForeignKey("wallets.id"),
        nullable=False,
    )
    album_id = Column(
        PG_UUID(as_uuid=True) if not _use_sqlite() else CompatUUID(),
        ForeignKey("albums.id"),
        nullable=False,
    )
    balance = Column(Numeric(10, 2), nullable=False, default=0)

    # Relationships
    wallet = relationship("Wallet", back_populates="album_balances")
    album = relationship("Album", backref="wallet_balances")


class WalletTransaction(Base):
    """IMUTÁVEL - Histórico financeiro"""
    __tablename__ = "wallet_transactions"

    id = Column(
        PG_UUID(as_uuid=True) if not _use_sqlite() else CompatUUID(),
        primary_key=True,
        default=uuid.uuid4,
    )
    wallet_id = Column(
        PG_UUID(as_uuid=True) if not _use_sqlite() else CompatUUID(),
        ForeignKey("wallets.id"),
        nullable=False,
    )
    album_id = Column(
        PG_UUID(as_uuid=True) if not _use_sqlite() else CompatUUID(),
        ForeignKey("albums.id"),
        nullable=False,
    )
    amount = Column(Numeric(10, 2), nullable=False)
    type = Column(SQLEnum(TransactionType, create_type=_use_sqlite()), nullable=False)
    reference_id = Column(
        PG_UUID(as_uuid=True) if not _use_sqlite() else CompatUUID(),
        nullable=True,
    )  # ID da order ou saque
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    # Relationships
    wallet = relationship("Wallet", back_populates="transactions")
    album = relationship("Album", backref="wallet_transactions")
