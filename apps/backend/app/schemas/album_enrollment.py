from datetime import datetime
from uuid import UUID
from typing import Optional

from pydantic import BaseModel


class AlbumEnrollmentResponse(BaseModel):
    id: UUID
    album_id: UUID
    user_id: UUID
    user_email: str
    status: str
    album_name: Optional[str] = None
    created_at: datetime
    reviewed_at: Optional[datetime] = None

    class Config:
        from_attributes = True
