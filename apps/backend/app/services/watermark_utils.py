"""
Utilitários compartilhados para proteção anti-IA em marcas d'água.
"""

from PIL import Image


def anti_ai_burnin(rgb_image: Image.Image, watermark_rgba: Image.Image, strength: int = 1) -> Image.Image:
    """
    Aplica variação mínima nos pixels onde havia marca d'água.
    Dificulta remoção por IA: a região deixa de ser 'superfície limpa' para inpainting.
    strength: ± desvio no canal (1-2); quase invisível mas quebra uniformidade.
    """
    if watermark_rgba.mode != "RGBA":
        return rgb_image
    alpha_layer = watermark_rgba.split()[-1]
    pixels = rgb_image.load()
    alpha_pixels = alpha_layer.load()
    w, h = rgb_image.size
    # Em imagens grandes o loop pixel-a-pixel fica muito lento; passo > 1 mantém efeito semelhante.
    step = 1
    if w * h > 900_000:
        step = 2
    if w * h > 2_500_000:
        step = 3
    for y in range(0, h, step):
        for x in range(0, w, step):
            if alpha_pixels[x, y] <= 12:
                continue
            delta = ((x + y) % 3 - 1) * strength
            r, g, b = pixels[x, y]
            g_new = max(0, min(255, g + delta))
            pixels[x, y] = (r, g_new, b)
    return rgb_image
