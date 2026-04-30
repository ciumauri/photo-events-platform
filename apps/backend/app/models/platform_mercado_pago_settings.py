"""Configuração global Mercado Pago (admin): chaves produção / teste, modo ativo."""

from sqlalchemy import Column, Integer, String, Text, DateTime
from sqlalchemy.sql import func

from app.core.database import Base


class PlatformMercadoPagoSettings(Base):
    """
    Linha única (id=1). Access token e webhooks em texto cifrado (Fernet).
    mp_mode: 'production' | 'test' — credenciais ativas conforme o dashboard MP.
    """

    __tablename__ = "platform_mercado_pago_settings"

    id = Column(Integer, primary_key=True)  # sempre 1

    mp_mode = Column(String(12), nullable=False, default="test")  # production | test

    production_public_key = Column(Text, nullable=True)
    production_access_token_encrypted = Column(Text, nullable=True)
    production_webhook_secret_encrypted = Column(Text, nullable=True)

    test_public_key = Column(Text, nullable=True)
    test_access_token_encrypted = Column(Text, nullable=True)
    test_webhook_secret_encrypted = Column(Text, nullable=True)

    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False)
