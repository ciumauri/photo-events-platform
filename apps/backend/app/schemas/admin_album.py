from __future__ import annotations

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, Field


class AdminAlbumItem(BaseModel):
    id: UUID
    name: str
    photographer_id: UUID
    photographer_email: str
    status: str
    visible_in_public_list: bool
    parent_album_id: UUID | None
    allows_subalbums: bool
    date: datetime


class AdminAlbumListResponse(BaseModel):
    items: list[AdminAlbumItem]
    total: int
    skip: int
    limit: int


class AdminAlbumVisibilityUpdate(BaseModel):
    visible_in_public_list: bool = Field(
        description="Álbum raiz: listagem na home/perfil. Pasta: publicada (True) ou rascunho (False)."
    )


def album_to_admin_item(album) -> AdminAlbumItem:
    ph = album.photographer
    email = ph.email if ph is not None else ""
    return AdminAlbumItem(
        id=album.id,
        name=album.name,
        photographer_id=album.photographer_id,
        photographer_email=email,
        status=album.status.value if hasattr(album.status, "value") else str(album.status),
        visible_in_public_list=bool(getattr(album, "visible_in_public_list", False)),
        parent_album_id=getattr(album, "parent_album_id", None),
        allows_subalbums=bool(getattr(album, "allows_subalbums", False)),
        date=album.date,
    )
