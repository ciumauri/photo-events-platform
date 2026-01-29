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
    thumbnail_path: Optional[str] = None
    watermark_url: Optional[str] = None  # URL para preview (com marca d'água pesada)
    thumbnail_url: Optional[str] = None  # URL para miniatura (degradada com watermark leve)
    created_at: datetime


class PhotoUploadResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    event_id: UUID
    watermark_url: Optional[str] = None  # URL pública para preview
    created_at: datetime
