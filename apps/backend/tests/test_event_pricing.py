"""Testes de agregação de preço dos álbuns no evento."""

from decimal import Decimal
from types import SimpleNamespace

from app.repositories.event_repository import _aggregate_album_pricing_rows


def _album(*, price=None, free=False, progressive=False):
    return SimpleNamespace(
        price_per_photo=price,
        allow_free_download=free,
        allow_progressive_discount=progressive,
    )


def test_aggregate_all_free():
    rows = [_album(free=True), _album(free=True)]
    out = _aggregate_album_pricing_rows(rows)
    assert out["allow_free_download"] is True
    assert out["price_per_photo"] is None


def test_aggregate_single_paid_price():
    rows = [_album(price=Decimal("12.49"))]
    out = _aggregate_album_pricing_rows(rows)
    assert out["price_per_photo"] == Decimal("12.49")
    assert out["price_per_photo_max"] is None
    assert out["allow_free_download"] is False


def test_aggregate_multiple_prices():
    rows = [_album(price=Decimal("10.00")), _album(price=Decimal("15.00"))]
    out = _aggregate_album_pricing_rows(rows)
    assert out["price_per_photo"] == Decimal("10.00")
    assert out["price_per_photo_max"] == Decimal("15.00")


def test_aggregate_empty_albums():
    out = _aggregate_album_pricing_rows([])
    assert out["has_albums"] is False
