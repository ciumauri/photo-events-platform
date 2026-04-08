"""Testes do redimensionamento do badge do fotógrafo."""

import pytest
from io import BytesIO

from PIL import Image, UnidentifiedImageError

from app.services.badge_image_service import (
    MAX_INPUT_BYTES,
    normalize_photographer_badge_jpeg,
)


def _jpeg_bytes(w: int, h: int) -> bytes:
    buf = BytesIO()
    Image.new("RGB", (w, h), color=(120, 80, 200)).save(buf, format="JPEG", quality=95)
    return buf.getvalue()


def test_normalize_resizes_large_image():
    raw = _jpeg_bytes(800, 600)
    out = normalize_photographer_badge_jpeg(raw)
    im = Image.open(BytesIO(out))
    assert im.format == "JPEG"
    assert max(im.size) <= 256


def test_normalize_keeps_small_image_under_cap():
    raw = _jpeg_bytes(100, 100)
    out = normalize_photographer_badge_jpeg(raw)
    im = Image.open(BytesIO(out))
    assert im.size == (100, 100)


def test_normalize_rejects_oversized_input():
    with pytest.raises(ValueError, match="20 MB"):
        normalize_photographer_badge_jpeg(b"\x00" * (MAX_INPUT_BYTES + 1))


def test_normalize_rejects_invalid_bytes():
    with pytest.raises(UnidentifiedImageError):
        normalize_photographer_badge_jpeg(b"not an image")
