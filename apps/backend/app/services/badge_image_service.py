"""
Redimensiona e comprime a foto do badge do fotógrafo (avatar pequeno no header / cards).
Saída sempre JPEG para ocupar pouco espaço no bucket.
"""

from io import BytesIO

from PIL import Image, ImageOps

# Limite de upload bruto (antes de processar)
MAX_INPUT_BYTES = 10 * 1024 * 1024
BADGE_MAX_EDGE = 256
JPEG_QUALITY = 86
MAX_PIXELS = 25_000_000


def normalize_photographer_badge_jpeg(raw: bytes) -> bytes:
    """
    Abre a imagem, converte para RGB, limita tamanho e devolve bytes JPEG.
    GIF: usa o primeiro frame.
    """
    if len(raw) > MAX_INPUT_BYTES:
        raise ValueError("Imagem demasiado grande para enviar (máx. 20 MB antes do processamento)")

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
        m = max(w, h)
        if m > BADGE_MAX_EDGE:
            ratio = BADGE_MAX_EDGE / m
            new_w = max(1, int(w * ratio))
            new_h = max(1, int(h * ratio))
            im = im.resize((new_w, new_h), Image.Resampling.LANCZOS)

        out = BytesIO()
        im.save(out, format="JPEG", quality=JPEG_QUALITY, optimize=True)
        return out.getvalue()
