from typing import Any, Optional
from uuid import UUID

from pydantic import BaseModel


class PhotoCheckoutSessionPollResponse(BaseModel):
    status: str
    order_id: Optional[UUID] = None
    """Preenchido após webhook ou botão concluir (convidado)."""
    order_ids: Optional[list[UUID]] = None
    """Quando a compra foi multi-álbum, lista de pedidos criados (um por álbum)."""
    access_token: Optional[str] = None
    refresh_token: Optional[str] = None
    is_new_user: Optional[bool] = None
    user: Optional[dict[str, Any]] = None
    error: Optional[str] = None
