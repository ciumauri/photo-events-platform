from decimal import Decimal
from typing import List
from uuid import UUID

from pydantic import BaseModel, Field


class PhotoGroupItemDraft(BaseModel):
    album_id: UUID
    photo_id: UUID
    price: Decimal = Field(ge=0)


class PhotoPurchaseGroupDraft(BaseModel):
    """Carrinho multi-álbum para sessão de checkout (1 pagamento → N pedidos)."""

    items: List[PhotoGroupItemDraft] = Field(min_length=1)
    customer_name: str | None = None

