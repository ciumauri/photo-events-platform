"""
Normalização de orientação EXIF (fotos 9:16 de telemóveis/câmaras).

Sem `ImageOps.exif_transpose`, o Pillow grava JPEG com pixels em landscape e tag
EXIF "rodar 90°". Navegadores antigos respeitam o EXIF; miniaturas geradas no servidor
não — ficam de lado na grelha e na capa do álbum.
"""

from io import BytesIO

from PIL import Image, ImageOps


def open_image_with_exif_orientation(image_bytes: bytes) -> Image.Image:
    """Abre bytes de imagem e aplica orientação EXIF aos pixels."""
    buf = BytesIO(image_bytes)
    im = Image.open(buf)
    if getattr(im, "n_frames", 1) > 1:
        im.seek(0)
    im.load()
    return ImageOps.exif_transpose(im)


def _to_rgb(im: Image.Image) -> Image.Image:
    if im.mode in ("RGBA", "LA"):
        bg = Image.new("RGB", im.size, (255, 255, 255))
        bg.paste(im, mask=im.split()[-1])
        return bg
    if im.mode != "RGB":
        return im.convert("RGB")
    return im


def normalize_image_bytes_exif(image_bytes: bytes, *, jpeg_quality: int = 92) -> bytes:
    """
    Corrige orientação EXIF e devolve JPEG (EXIF de rotação removido nos pixels).
    Usar antes de gravar original / derivados no storage.
    """
    im = open_image_with_exif_orientation(image_bytes)
    im = _to_rgb(im)
    out = BytesIO()
    im.save(out, format="JPEG", quality=jpeg_quality, optimize=True)
    return out.getvalue()
