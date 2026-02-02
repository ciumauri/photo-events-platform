"""
Schemas para Nano Banana - Validação de dados
"""

from pydantic import BaseModel
from uuid import UUID
from datetime import datetime
from typing import Optional


class NanoBananaUsageInfo(BaseModel):
    """Informações de uso mensal do fotógrafo"""
    
    user_id: UUID
    photos_processed_this_month: int
    monthly_limit: int
    remaining: int
    percentage_used: float
    can_process: bool
    current_month: str
    
    class Config:
        from_attributes = True


class BatchProcessResult(BaseModel):
    """Resultado do processamento em batch"""
    
    success: bool
    album_id: UUID
    filtered_count: int  # Removidas por qualidade
    processed_count: int  # Processadas com Nano Banana
    failed_count: int  # Falharam
    total_input: int
    usage_remaining: int
    limit_reached: bool
    message: str
    
    class Config:
        from_attributes = True


class ProcessPhotoRequest(BaseModel):
    """Requisição para processar uma foto"""
    
    photo_id: UUID
    prompt: Optional[str] = "Melhore a iluminação, cores e contraste"


class ProcessPhotoResponse(BaseModel):
    """Resposta do processamento de uma foto"""
    
    success: bool
    photo_id: UUID
    processed: bool
    reason: Optional[str]  # Se não foi processado, por quê
    usage_remaining: int
    limit_reached: bool
