"""
Redimensiona e comprime a capa do evento (banner 16:9 nos cards).
Saída sempre JPEG para ocupar pouco espaço no bucket.
"""

from io import BytesIO

from PIL import Image, ImageOps

MAX_INPUT_BYTES = 10 * 1024 * 1024
COVER_MAX_WIDTH = 1920
COVER_MAX_HEIGHT = 1080
JPEG_QUALITY = 88
MAX_PIXELS = 25_000_000


def normalize_event_cover_jpeg(raw: bytes) -> bytes:
    """
    Abre a imagem, converte para RGB, limita tamanho e devolve bytes JPEG.
    GIF: usa o primeiro frame.
    """
    if len(raw) > MAX_INPUT_BYTES:
        raise ValueError("Imagem demasiado grande para enviar (máx. 10 MB antes do processamento)")

    buf = BytesIO(raw)
    with Image.open(buf) as im:
        if getattr(im, "n_frames", 1) > 1:
            im.seek(0)
        im = ImageOps.exif_transpose(im)
        w, h = im.size
        if w * h > MAX_PIXELS:
            raise ValueError("Resolução da imagem é demasiado alta")

        im.load()

        if im.mode in ("RGBA", "LA"):
            rgba = im.convert("RGBA")
            bg = Image.new("RGB", im.size, (255, 255, 255))
            bg.paste(rgba, mask=rgba.split()[-1])
            im = bg
        elif im.mode == "P" and "transparency" in im.info:
            im = im.convert("RGBA")
            bg = Image.new("RGB", im.size, (255, 255, 255))
            bg.paste(im, mask=im.split()[-1])
            im = bg
        elif im.mode != "RGB":
            im = im.convert("RGB")

        w, h = im.size
        scale = min(COVER_MAX_WIDTH / w, COVER_MAX_HEIGHT / h, 1.0)
        if scale < 1.0:
            new_w = max(1, int(w * scale))
            new_h = max(1, int(h * scale))
            im = im.resize((new_w, new_h), Image.Resampling.LANCZOS)

        out = BytesIO()
        im.save(out, format="JPEG", quality=JPEG_QUALITY, optimize=True)
        return out.getvalue()
