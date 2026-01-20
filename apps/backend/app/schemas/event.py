from pydantic import BaseModel
from datetime import datetime
from uuid import UUID

from app.models.event import EventStatus


class EventBase(BaseModel):
    name: str
    date: datetime
    status: EventStatus = EventStatus.DRAFT


class EventCreate(EventBase):
    pass


class EventResponse(EventBase):
    id: UUID
    photographer_id: UUID
    created_at: datetime

    class Config:
        from_attributes = True
