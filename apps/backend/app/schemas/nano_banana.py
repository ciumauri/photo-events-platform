"""
Schemas para Nano Banana (Image Processing via Google Gemini)
"""

from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import datetime
from uuid import UUID


class NanoBananaRequest(BaseModel):
    """Requisição de processamento de foto com Nano Banana"""
    
    prompt: str = Field(
        ...,
        min_length=10,
        max_length=500,
        description="Descrição do que fazer com a foto (ex: 'Melhorar iluminação e cores')"
    )
    style: Optional[str] = Field(
        None,
        description="Estilo a aplicar (professional, artistic, vintage, etc)"
    )
    advanced_options: Optional[dict] = Field(
        None,
        description="Opções avançadas: brightness_adjustment, contrast_adjustment, etc"
    )


class QualityCheckIssue(BaseModel):
    """Problema encontrado na verificação de qualidade"""
    
    type: str = Field(..., description="Tipo: blur, duplicate, resolution, nsfw, etc")
    severity: str = Field(..., description="Severidade: low, warning, high")
    score: Optional[float] = Field(None, description="Score da métrica (0-100)")
    message: str = Field(..., description="Descrição do problema")
    similar_to: Optional[UUID] = Field(None, description="ID da foto similar (se duplicate)")


class QualityCheckResult(BaseModel):
    """Resultado da verificação de qualidade"""
    
    photo_id: UUID
    passed: bool = Field(..., description="Passou na validação?")
    issues: List[QualityCheckIssue] = Field(default_factory=list)
    can_process: bool = Field(..., description="Pode processar com Nano Banana?")
    recommendation: Optional[str] = Field(None, description="Recomendação ao usuário")


class TokenBalance(BaseModel):
    """Saldo de tokens do usuário"""
    
    balance: int = Field(..., description="Tokens disponíveis")
    plan: str = Field(..., description="Plano: free, basic, pro, enterprise")
    total_used: int = Field(..., description="Total de tokens usados até agora")
    monthly_reset_date: Optional[datetime] = Field(None, description="Data de reset mensal")


class ProcessingResult(BaseModel):
    """Resultado do processamento de foto"""
    
    success: bool
    photo_id: UUID
    processed_photo_url: str = Field(..., description="URL da foto processada")
    tokens_used: int = Field(..., description="Tokens gastos neste processamento")
    tokens_remaining: int = Field(..., description="Tokens restantes")
    processing_time_ms: int = Field(..., description="Tempo de processamento em ms")
    result_photo_id: Optional[UUID] = Field(None, description="ID da foto salva no banco")


class NanoBananaTransaction(BaseModel):
    """Registro de transação de processamento"""
    
    id: UUID
    user_id: UUID
    photo_id: UUID
    tokens_used: int
    prompt: str
    status: str = Field(..., description="pending, completed, failed")
    result_photo_id: Optional[UUID] = None
    error_message: Optional[str] = None
    created_at: datetime
    completed_at: Optional[datetime] = None


class UpgradePlanRequest(BaseModel):
    """Requisição de upgrade de plano"""
    
    plan: str = Field(
        ...,
        description="Novo plano: basic, pro, enterprise"
    )


class UpgradePlanResponse(BaseModel):
    """Resposta de upgrade de plano"""
    
    success: bool
    new_plan: str
    new_balance: int
    monthly_limit: int
