from decimal import Decimal
from typing import List
from uuid import UUID

from pydantic import BaseModel, Field


class PhotoItemDraft(BaseModel):
    photo_id: UUID
    price: Decimal = Field(ge=0)


class PhotoPurchaseDraft(BaseModel):
    """Carrinho para sessão de checkout (webhook) — total validado no servidor."""
    album_id: UUID
    items: List[PhotoItemDraft] = Field(min_length=1)
    customer_name: str | None = None
