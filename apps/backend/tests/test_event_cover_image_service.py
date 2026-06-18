"""Testes do serviço de capa de evento."""

from io import BytesIO

import pytest
from PIL import Image

from app.services.event_cover_image_service import (
    MAX_INPUT_BYTES,
    normalize_event_cover_jpeg,
)


def _jpeg_bytes(w: int, h: int) -> bytes:
    im = Image.new("RGB", (w, h), color=(120, 80, 200))
    out = BytesIO()
    im.save(out, format="JPEG")
    return out.getvalue()


def test_normalize_event_cover_jpeg_resizes_large_image():
    raw = _jpeg_bytes(4000, 3000)
    out = normalize_event_cover_jpeg(raw)
    with Image.open(BytesIO(out)) as im:
        assert im.size[0] <= 1920
        assert im.size[1] <= 1080


def test_normalize_event_cover_jpeg_keeps_small_image():
    raw = _jpeg_bytes(800, 450)
    out = normalize_event_cover_jpeg(raw)
    with Image.open(BytesIO(out)) as im:
        assert im.size == (800, 450)


def test_normalize_event_cover_jpeg_rejects_oversized_input():
    with pytest.raises(ValueError, match="demasiado grande"):
        normalize_event_cover_jpeg(b"\x00" * (MAX_INPUT_BYTES + 1))


def test_normalize_event_cover_jpeg_rejects_invalid_data():
    with pytest.raises(Exception):
        normalize_event_cover_jpeg(b"not an image")
