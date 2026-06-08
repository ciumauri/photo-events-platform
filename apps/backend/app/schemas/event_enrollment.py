from pydantic import BaseModel
from datetime import datetime
from uuid import UUID
from typing import Optional


class EventEnrollmentResponse(BaseModel):
    id: UUID
    event_id: UUID
    user_id: UUID
    user_email: str
    status: str
    event_name: Optional[str] = None
    created_at: datetime
    reviewed_at: Optional[datetime] = None

    class Config:
        from_attributes = True
