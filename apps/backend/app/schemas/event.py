from pydantic import BaseModel
from datetime import datetime
from uuid import UUID
from decimal import Decimal
from typing import Optional

from app.models.album import AlbumStatus, AlbumCategory


class EventBase(BaseModel):
    name: str
    description: Optional[str] = None
    start_date: datetime
    end_date: Optional[datetime] = None
    status: AlbumStatus = AlbumStatus.DRAFT
    location: Optional[str] = None
    cover_image: Optional[str] = None
    category: Optional[AlbumCategory] = None
    category_slug: Optional[str] = None
    price_per_photo: Optional[Decimal] = None
    allow_free_download: bool = False
    allow_progressive_discount: bool = False
    accepts_enrollments: bool = False
    visible_in_public_list: bool = False


class EventCreate(BaseModel):
    """Só metadados do evento — preço/categoria ficam no álbum."""

    name: str
    description: Optional[str] = None
    start_date: datetime
    end_date: Optional[datetime] = None
    status: AlbumStatus = AlbumStatus.DRAFT
    location: Optional[str] = None
    accepts_enrollments: bool = False
    visible_in_public_list: bool = False


class EventUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    start_date: Optional[datetime] = None
    end_date: Optional[datetime] = None
    status: Optional[AlbumStatus] = None
    location: Optional[str] = None
    accepts_enrollments: Optional[bool] = None
    visible_in_public_list: Optional[bool] = None


class EventAlbumCreate(BaseModel):
    """Álbum dentro do evento (ex.: São Gonçalo) — com preço e categoria."""

    name: str
    date: datetime
    location: Optional[str] = None
    category: Optional[AlbumCategory] = None
    category_slug: Optional[str] = None
    price_per_photo: Optional[Decimal] = None
    allow_free_download: bool = False
    allow_progressive_discount: bool = False
    allows_subalbums: bool = True
    visible_in_public_list: bool = False
    status: AlbumStatus = AlbumStatus.DRAFT


class EventFolderCreate(BaseModel):
    """Pasta dentro do álbum (ex.: dia 1)."""

    name: str
    date: datetime


class EventResponse(EventBase):
    id: UUID
    organizer_id: UUID
    organizer_slug: Optional[str] = None
    organizer_name: Optional[str] = None
    created_at: datetime
    album_count: int = 0
    price_per_photo_max: Optional[Decimal] = None

    class Config:
        from_attributes = True


class EventListResponse(BaseModel):
    items: list[EventResponse]
    total: int
    skip: int
    limit: int
