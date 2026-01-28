from pydantic import BaseModel, ConfigDict
from datetime import datetime
from uuid import UUID
from typing import Optional


class PhotoResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    
    id: UUID
    event_id: UUID
    original_path: str
    watermark_path: str
    watermark_url: Optional[str] = None  # URL pública para preview (com marca d'água)
    thumbnail_url: Optional[str] = None  # URL para miniatura (sem marca d'água - apenas original)
    created_at: datetime


class PhotoUploadResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    
    id: UUID
    event_id: UUID
    watermark_url: Optional[str] = None  # URL pública para preview
    created_at: datetime
