from pydantic import BaseModel
from datetime import datetime
from uuid import UUID
from decimal import Decimal
from typing import Optional


class EventEnrollmentResponse(BaseModel):
    id: UUID
    event_id: UUID
    user_id: UUID
    user_email: str
    status: str
    event_name: Optional[str] = None
    event_start_date: Optional[datetime] = None
    event_end_date: Optional[datetime] = None
    event_location: Optional[str] = None
    event_cover_image: Optional[str] = None
    organizer_name: Optional[str] = None
    organizer_slug: Optional[str] = None
    event_category_slug: Optional[str] = None
    event_price_per_photo: Optional[Decimal] = None
    event_price_per_photo_max: Optional[Decimal] = None
    event_allow_free_download: bool = False
    album_count: int = 0
    created_at: datetime
    reviewed_at: Optional[datetime] = None

    class Config:
        from_attributes = True
