"""
Modelos ORM para Nano Banana (Image Processing)
"""

from sqlalchemy import Column, String, Integer, DateTime, UUID, ForeignKey, Boolean, Text
from sqlalchemy.orm import relationship
from datetime import datetime
import uuid

from app.core.database import Base


class NanoBananaTokens(Base):
    """Saldo de tokens de cada usuário para Nano Banana"""
    
    __tablename__ = "nano_banana_tokens"
    
    id = Column(UUID, primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID, ForeignKey("users.id"), nullable=False, unique=True, index=True)
    
    # Saldo atual de tokens
    balance = Column(Integer, default=50, nullable=False)
    
    # Plano do usuário
    plan = Column(String(50), default="free", nullable=False)  # free, basic, pro, enterprise
    
    # Estatísticas
    total_used = Column(Integer, default=0, nullable=False)
    
    # Datas
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)
    last_reset = Column(DateTime, nullable=True)
    
    # Relacionamentos
    user = relationship("User", back_populates="nano_banana_tokens")
    
    def __repr__(self):
        return f"<NanoBananaTokens user_id={self.user_id} balance={self.balance} plan={self.plan}>"


class NanoBananaTransaction(Base):
    """Registro de cada processamento de foto"""
    
    __tablename__ = "nano_banana_transactions"
    
    id = Column(UUID, primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID, ForeignKey("users.id"), nullable=False, index=True)
    photo_id = Column(UUID, ForeignKey("photos.id"), nullable=False, index=True)
    
    # Detalhes da transação
    tokens_used = Column(Integer, nullable=False)
    prompt = Column(Text, nullable=False)
    
    # Status e resultado
    status = Column(String(50), default="pending", nullable=False)  # pending, completed, failed
    result_photo_id = Column(UUID, ForeignKey("photos.id"), nullable=True)
    error_message = Column(Text, nullable=True)
    
    # Datas
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False, index=True)
    completed_at = Column(DateTime, nullable=True)
    
    # Relacionamentos
    # Relacionamento com User (one-to-many: um usuário pode ter muitas transações)
    # Removemos relacionamento direto com NanoBananaTokens pois o acesso é via user_id
    
    def __repr__(self):
        return f"<NanoBananaTransaction user={self.user_id} status={self.status} tokens={self.tokens_used}>"
