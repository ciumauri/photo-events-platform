from datetime import datetime
from uuid import UUID
from typing import Optional

from pydantic import BaseModel, EmailStr


class AlbumMemberCreate(BaseModel):
    email: EmailStr


class AlbumMemberResponse(BaseModel):
    id: UUID
    album_id: UUID
    user_id: UUID
    email: str
    invited_by: Optional[UUID] = None
    created_at: datetime

    class Config:
        from_attributes = True


class AlbumInvitationCreate(BaseModel):
    email: Optional[EmailStr] = None
    expires_in_days: int = 14


class AlbumInvitationResponse(BaseModel):
    id: UUID
    album_id: UUID
    token: str
    email: Optional[str] = None
    expires_at: datetime
    accepted_at: Optional[datetime] = None
    created_at: datetime
    invite_path: str

    class Config:
        from_attributes = True


class AlbumInvitationPreview(BaseModel):
    album_id: UUID
    album_name: str
    album_date: datetime
    album_location: Optional[str] = None
    email_restricted: bool
    expires_at: datetime
