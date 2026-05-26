"""Testes de normalização EXIF."""

from io import BytesIO

from PIL import Image

from app.services.image_orientation import (
    normalize_image_bytes_exif,
    open_image_with_exif_orientation,
)
from app.services.thumbnail_service import ThumbnailService


def _jpeg_with_orientation(width: int, height: int, orientation: int) -> bytes:
    img = Image.new("RGB", (width, height), color=(10, 120, 200))
    exif = Image.Exif()
    exif[0x0112] = orientation
    buf = BytesIO()
    img.save(buf, format="JPEG", exif=exif)
    return buf.getvalue()


def test_open_image_with_exif_orientation_swaps_dimensions():
    # Ficheiro guardado em landscape com tag "rodar 90°" → pixels finais em portrait
    raw = _jpeg_with_orientation(400, 300, 6)
    im = open_image_with_exif_orientation(raw)
    assert im.size == (300, 400)


def test_normalize_image_bytes_strips_rotation_tag():
    raw = _jpeg_with_orientation(400, 300, 6)
    out = normalize_image_bytes_exif(raw)
    im = Image.open(BytesIO(out))
    assert im.size == (300, 400)
    assert im.getexif().get(0x0112, 1) in (None, 1)


def test_thumbnail_portrait_after_exif_transpose():
    raw = _jpeg_with_orientation(600, 400, 6)
    thumb_bytes = ThumbnailService().generate_thumbnail(raw, max_size=500)
    thumb = Image.open(BytesIO(thumb_bytes))
    assert thumb.size[1] > thumb.size[0]
