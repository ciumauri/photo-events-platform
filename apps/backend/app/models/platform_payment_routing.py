"""
Encaminhamento: qual gateway trata PIX e qual trata cartão (Stripe, Mercado Pago ou nenhum).
Linha única (id=1). Valores: none | stripe | mercado_pago
"""

from sqlalchemy import Column, Integer, String, DateTime
from sqlalchemy.sql import func

from app.core.database import Base


class PlatformPaymentRouting(Base):
    __tablename__ = "platform_payment_routing"

    id = Column(Integer, primary_key=True)  # sempre 1
    # Qual gateway processa cada método
    pix_provider = Column(String(20), nullable=False, default="mercado_pago")
    card_provider = Column(String(20), nullable=False, default="stripe")
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False)
