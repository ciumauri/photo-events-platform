from pydantic import BaseModel
from datetime import datetime
from uuid import UUID
from decimal import Decimal
from typing import Optional

from app.models.album import AlbumStatus, AlbumCategory


class AlbumBase(BaseModel):
    name: str
    date: datetime
    status: AlbumStatus = AlbumStatus.DRAFT
    location: Optional[str] = None
    cover_image: Optional[str] = None
    category: Optional[AlbumCategory] = None
    # Slug de GET /api/albums/categories (ex. mountain-bike); se enviado, o servidor deriva `category`.
    category_slug: Optional[str] = None
    price_per_photo: Optional[Decimal] = None
    allow_free_download: Optional[bool] = False
    allow_progressive_discount: Optional[bool] = False
    allows_subalbums: bool = False
    parent_album_id: Optional[UUID] = None
    visible_in_public_list: bool = False
    accepts_enrollments: bool = False
    event_id: Optional[UUID] = None


class AlbumCreate(AlbumBase):
    """parent_album_id: se definido, cria subálbum (ex.: data da sessão). Exige allows_subalbums no pai."""


class AlbumUpdate(BaseModel):
    name: Optional[str] = None
    date: Optional[datetime] = None
    status: Optional[AlbumStatus] = None
    location: Optional[str] = None
    cover_image: Optional[str] = None
    category: Optional[AlbumCategory] = None
    category_slug: Optional[str] = None
    price_per_photo: Optional[Decimal] = None
    allow_free_download: Optional[bool] = None
    allow_progressive_discount: Optional[bool] = None
    allows_subalbums: Optional[bool] = None
    visible_in_public_list: Optional[bool] = None
    accepts_enrollments: Optional[bool] = None
    event_id: Optional[UUID] = None


class AlbumCategoryOptionSchema(BaseModel):
    """Uma opção do select de categoria (slug, rótulo, enum persistido)."""

    value: str
    label: str
    category: str


class AlbumResponse(AlbumBase):
    id: UUID
    photographer_id: UUID
    photographer_slug: Optional[str] = None  # nick para URL: registraae.com/fotografo
    photographer_badge_url: Optional[str] = None  # foto do fotógrafo no badge (URL assinada)
    created_at: datetime
    total_photos: int = 0  # Fotos neste álbum + subálbuns diretos
    subalbum_count: int = 0  # Número de subálbuns diretos
    # owner | upload | null — papel do usuário autenticado neste álbum
    access_role: Optional[str] = None

    class Config:
        from_attributes = True


class AlbumListResponse(BaseModel):
    items: list[AlbumResponse]
    total: int
    skip: int
    limit: int
