"""Configuração global Stripe (admin): chaves live/test, modo ativo, comissões."""

from sqlalchemy import Column, Integer, String, Text, DateTime
from sqlalchemy.sql import func

from app.core.database import Base


class PlatformStripeSettings(Base):
    """
    Linha única (id=1). Chaves secretas e webhooks em texto cifrado (Fernet).
    stripe_mode: 'live' usa chaves de produção; 'test' usa chaves de sandbox (test).
    """

    __tablename__ = "platform_stripe_settings"

    id = Column(Integer, primary_key=True)  # sempre 1

    stripe_mode = Column(String(8), nullable=False, default="test")  # live | test

    stripe_live_publishable_key = Column(Text, nullable=True)
    stripe_live_secret_encrypted = Column(Text, nullable=True)
    stripe_live_webhook_secret_encrypted = Column(Text, nullable=True)

    stripe_test_publishable_key = Column(Text, nullable=True)
    stripe_test_secret_encrypted = Column(Text, nullable=True)
    stripe_test_webhook_secret_encrypted = Column(Text, nullable=True)

    # JSON: faixas de comissão da plataforma (Stripe Connect) por volume de vendas (BRL)
    commission_tiers_json = Column(Text, nullable=True)

    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False)
