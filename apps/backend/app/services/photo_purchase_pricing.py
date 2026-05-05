"""Validação de itens/valor de carrinho de fotos (mesma regra que o pedido)."""

from __future__ import annotations

import json
from decimal import Decimal
from uuid import UUID
from typing import Any

from sqlalchemy.orm import Session

from app.models.album import Album
from app.models.photo import Photo
from app.schemas.order import OrderItemCreate


def apply_progressive_discount(subtotal: Decimal, item_count: int, allow_discount: bool) -> Decimal:
    if not allow_discount or item_count < 2:
        return subtotal
    if item_count >= 10:
        pct = Decimal("20")
    elif item_count >= 5:
        pct = Decimal("10")
    else:
        pct = Decimal("5")
    discount = subtotal * pct / Decimal("100")
    return (subtotal - discount).quantize(Decimal("0.01"))


def build_order_items_and_total(
    db: Session,
    album_id: UUID,
    raw_items: list[dict[str, Any]],
) -> tuple[list[OrderItemCreate], Decimal]:
    """
    valida preços/álbum, devolve OrderItemCreate e total com desconto progressivo.
    raw_items: { "photo_id", "price" } (pydantic/JSON)
    """
    if not raw_items:
        raise ValueError("Carrinho vazio")

    album = db.query(Album).filter(Album.id == album_id).first()
    if not album:
        raise ValueError("Álbum não encontrado")

    out: list[OrderItemCreate] = []
    subtotal = Decimal("0")

    for it in raw_items:
        try:
            pid = UUID(str(it.get("photo_id", "")))
            pr = it.get("price", "0")
            price = Decimal(str(pr))
        except Exception as e:
            raise ValueError("Item de carrinho inválido") from e
        if price < 0:
            raise ValueError("Preço inválido")
        ph = db.query(Photo).filter(Photo.id == pid).first()
        if not ph or ph.album_id != album_id:
            raise ValueError(f"Foto {pid} inválida para este álbum")
        out.append(OrderItemCreate(photo_id=pid, price=price))
        subtotal += price

    allow = getattr(album, "allow_progressive_discount", False) or False
    total = apply_progressive_discount(subtotal, len(out), allow)
    return out, total


def build_group_items_and_total(
    db: Session,
    raw_items: list[dict[str, Any]],
) -> tuple[dict[UUID, list[OrderItemCreate]], Decimal]:
    """
    valida itens multi-álbum e calcula total como soma dos subtotais por álbum
    aplicando desconto progressivo por álbum.

    raw_items: [{ "album_id", "photo_id", "price" }]
    returns: (items_por_album, total)
    """
    if not raw_items:
        raise ValueError("Carrinho vazio")

    by_album_raw: dict[UUID, list[dict[str, Any]]] = {}
    for it in raw_items:
        try:
            aid = UUID(str(it.get("album_id", "")))
        except Exception as e:
            raise ValueError("Item de carrinho inválido") from e
        by_album_raw.setdefault(aid, []).append(it)

    by_album_items: dict[UUID, list[OrderItemCreate]] = {}
    total = Decimal("0")
    for aid, lst in by_album_raw.items():
        items, album_total = build_order_items_and_total(db, aid, lst)
        by_album_items[aid] = items
        total += album_total

    return by_album_items, total.quantize(Decimal("0.01"))


def items_to_json_string(items: list[OrderItemCreate]) -> str:
    return json.dumps(
        [{"photo_id": str(x.photo_id), "price": str(x.price)} for x in items],
        ensure_ascii=False,
    )


def order_items_from_json(s: str) -> list[OrderItemCreate]:
    data = json.loads(s)
    return [
        OrderItemCreate(photo_id=UUID(str(x["photo_id"])), price=Decimal(str(x["price"])))
        for x in data
    ]
