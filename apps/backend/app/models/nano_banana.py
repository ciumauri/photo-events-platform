"""
Modelos para uso de IA (Hugging Face) - rastreio de uso mensal por fotógrafo
"""

from sqlalchemy import Column, String, Integer, DateTime, UUID, ForeignKey, Boolean
from sqlalchemy.orm import relationship
from datetime import datetime
import uuid

from app.core.database import Base


class NanoBananaUsage(Base):
    """Rastreia uso mensal de processamento com IA por fotógrafo (tabela legada: nano_banana_usage)"""
    
    __tablename__ = "nano_banana_usage"
    
    id = Column(UUID, primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID, ForeignKey("users.id"), nullable=False, unique=True, index=True)
    
    # Uso do mês atual
    photos_processed_this_month = Column(Integer, default=0, nullable=False)
    
    # Limite baseado no plano
    monthly_limit = Column(Integer, nullable=False)  # 50, 500, 10000, etc
    
    # Rastreamento
    current_month = Column(String(7), nullable=False)  # "2026-02" para facilitar reset
    last_reset = Column(DateTime, default=datetime.utcnow, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)
    
    # Relacionamento
    user = relationship("User", back_populates="nano_banana_usage")
    
    def __repr__(self):
        return f"<NanoBananaUsage user={self.user_id} usage={self.photos_processed_this_month}/{self.monthly_limit}>"
    
    def can_process(self) -> bool:
        """Verifica se ainda tem limite para processar"""
        return self.photos_processed_this_month < self.monthly_limit
    
    def get_remaining(self) -> int:
        """Retorna quantas fotos ainda pode processar este mês"""
        return max(0, self.monthly_limit - self.photos_processed_this_month)
    
    def get_percentage_used(self) -> float:
        """Retorna percentual de uso (0-100)"""
        if self.monthly_limit == 0:
            return 0
        return (self.photos_processed_this_month / self.monthly_limit) * 100
