from pydantic import BaseModel
from datetime import datetime
from uuid import UUID
from decimal import Decimal
from typing import Optional

from app.models.event import EventStatus, EventCategory


class EventBase(BaseModel):
    name: str
    date: datetime
    status: EventStatus = EventStatus.DRAFT
    location: Optional[str] = None
    cover_image: Optional[str] = None
    category: Optional[EventCategory] = None
    price_per_photo: Optional[Decimal] = None
    allow_free_download: Optional[bool] = False
    allow_progressive_discount: Optional[bool] = False


class EventCreate(EventBase):
    pass


class EventUpdate(BaseModel):
    name: Optional[str] = None
    date: Optional[datetime] = None
    status: Optional[EventStatus] = None
    location: Optional[str] = None
    cover_image: Optional[str] = None
    category: Optional[EventCategory] = None
    price_per_photo: Optional[Decimal] = None
    allow_free_download: Optional[bool] = None
    allow_progressive_discount: Optional[bool] = None


class EventResponse(EventBase):
    id: UUID
    photographer_id: UUID
    photographer_slug: Optional[str] = None  # nick para URL: registraae.com/fotografo
    created_at: datetime
    total_photos: int = 0  # Contagem de fotos do evento

    class Config:
        from_attributes = True
