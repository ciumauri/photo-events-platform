"""
Serviço para gerar miniaturas protegidas contra roubo e remoção por IA.
- Marcas fragmentadas com jitter (dificulta máscara única para inpainting).
- Burn-in estrutural sutil nas regiões da marca (dificulta preenchimento limpo por IA).
"""

from io import BytesIO
import random
from PIL import Image, ImageDraw, ImageFont
from typing import BinaryIO

from app.services.image_orientation import open_image_with_exif_orientation
from app.services.watermark_utils import anti_ai_burnin


class ThumbnailService:
    """Serviço para gerar miniaturas protegidas"""

    def generate_thumbnail(self, image_bytes: bytes, max_size: int = 800, quality: int = 60) -> bytes:
        """
        Gera uma miniatura degradada com watermark leve
        
        Args:
            image_bytes: Conteúdo da imagem original em bytes
            max_size: Tamanho máximo da miniatura (largura ou altura)
            quality: Qualidade JPEG (0-100, menor = mais compressão)
            
        Returns:
            Miniatura em bytes
        """
        image = open_image_with_exif_orientation(image_bytes)
        
        # Converter para RGB se necessário
        if image.mode != 'RGB':
            image = image.convert('RGB')
        
        # Redimensionar mantendo proporção
        width, height = image.size
        if width > height:
            if width > max_size:
                new_width = max_size
                new_height = int(height * (max_size / width))
            else:
                new_width = width
                new_height = height
        else:
            if height > max_size:
                new_height = max_size
                new_width = int(width * (max_size / height))
            else:
                new_width = width
                new_height = height
        
        # Redimensionar com alta qualidade de downsampling
        thumbnail = image.resize((new_width, new_height), Image.Resampling.LANCZOS)
        
        # Aplicar watermark leve (mais sutil que o preview)
        thumbnail = self._apply_light_watermark(thumbnail)
        
        output = BytesIO()
        thumbnail.save(
            output,
            format="JPEG",
            quality=quality,
            optimize=True,
            progressive=True,
            subsampling=2,
        )
        output.seek(0)

        return output.getvalue()
    
    def _apply_light_watermark(self, image: Image.Image) -> Image.Image:
        """
        Aplica watermark na miniatura: várias repetições de "Registraaê" + traços diagonais sutis.
        Proteção reforçada mantendo aspecto limpo.
        """
        width, height = image.size
        short_edge = min(width, height)
        
        watermark = Image.new('RGBA', (width, height), (0, 0, 0, 0))
        draw = ImageDraw.Draw(watermark)
        
        # Texto "Registraaê" — opacidade visível mas não pesada
        text_opacity = 90
        text_color = (255, 255, 255, text_opacity)
        
        font_size = max(int(short_edge * 0.030), 14)
        font_size_small = max(int(short_edge * 0.026), 12)
        try:
            font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", font_size)
            font_small = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", font_size_small)
        except Exception:
            try:
                font = ImageFont.truetype("/System/Library/Fonts/Helvetica.ttc", font_size)
                font_small = ImageFont.truetype("/System/Library/Fonts/Helvetica.ttc", font_size_small)
            except Exception:
                font = ImageFont.load_default()
                font_small = font
        
        text = "Registraaê"
        text_bbox = draw.textbbox((0, 0), text, font=font)
        text_w = text_bbox[2] - text_bbox[0]
        text_h = text_bbox[3] - text_bbox[1]
        
        # Base do texto para reutilizar com jitter de rotação (dificulta máscara única para IA)
        text_img_base = Image.new('RGBA', (int(text_w * 1.8), int(text_h * 1.8)), (0, 0, 0, 0))
        text_draw = ImageDraw.Draw(text_img_base)
        text_draw.text((text_w * 0.2, text_h * 0.2), text, fill=text_color, font=font)
        rng = random.Random(width * 31337 + height)
        jitter_px, jitter_deg = 8, 6
        step_x = max(int(text_w * 1.2), width // 4)
        step_y = max(int(text_h * 1.2), height // 4)
        for y in range(-text_h * 2, height + text_h * 2, step_y):
            for x in range(-text_w * 2, width + text_w * 2, step_x):
                offset_x = (y // step_y % 2) * (step_x // 2)
                paste_x = x + offset_x + rng.randint(-jitter_px, jitter_px)
                paste_y = y + rng.randint(-jitter_px, jitter_px)
                angle = -28 + rng.uniform(-jitter_deg, jitter_deg)
                text_img = text_img_base.rotate(angle, expand=True, fillcolor=(0, 0, 0, 0))
                watermark.paste(text_img, (paste_x, paste_y), text_img)
        
        # "Proibido reprodução" e "Valorize o fotógrafo" — várias cópias, boa opacidade, sempre dentro da imagem
        secondary_opacity = 150
        secondary_color = (255, 255, 255, secondary_opacity)
        prohibited = "Proibido reprodução"
        valorize = "Valorize o fotógrafo"
        for label, (cx, cy) in [
            (prohibited, (width * 0.2, height * 0.15)),
            (prohibited, (width * 0.5, height * 0.35)),
            (prohibited, (width * 0.8, height * 0.75)),
            (prohibited, (width * 0.25, height * 0.9)),
            (prohibited, (width * 0.75, height * 0.2)),
            (valorize, (width * 0.8, height * 0.3)),
            (valorize, (width * 0.2, height * 0.7)),
            (valorize, (width * 0.5, height * 0.6)),
            (valorize, (width * 0.75, height * 0.85)),
            (valorize, (width * 0.3, height * 0.45)),
        ]:
            bbox = draw.textbbox((0, 0), label, font=font_small)
            tw = bbox[2] - bbox[0]
            th = bbox[3] - bbox[1]
            txt_img = Image.new("RGBA", (int(tw * 1.5), int(th * 1.5)), (0, 0, 0, 0))
            ImageDraw.Draw(txt_img).text((tw * 0.2, th * 0.2), label, fill=secondary_color, font=font_small)
            txt_img = txt_img.rotate(-25, expand=True, fillcolor=(0, 0, 0, 0))
            px = int(cx - txt_img.width // 2)
            py = int(cy - txt_img.height // 2)
            px = max(0, min(width - txt_img.width, px))
            py = max(0, min(height - txt_img.height, py))
            watermark.paste(txt_img, (px, py), txt_img)
        
        # Traços diagonais mais sutis (duas direções, opacidade baixa)
        line_spacing = max(20, int(short_edge * 0.055))
        # Direção 1 — muito sutil
        line_color_1 = (255, 255, 255, 18)
        for i in range(-height, width + height, line_spacing):
            draw.line([(i, 0), (i + height, height)], fill=line_color_1, width=1)
        # Direção 2 — cruzamento sutil
        line_color_2 = (255, 255, 255, 14)
        for i in range(-height, width + height, line_spacing):
            draw.line([(i, height), (i + height, 0)], fill=line_color_2, width=1)
        # Grade fina extra (traços ainda mais sutis)
        line_spacing_fine = max(12, int(short_edge * 0.028))
        line_color_fine = (255, 255, 255, 8)
        for i in range(-height, width + height, line_spacing_fine):
            draw.line([(i, 0), (i + height, height)], fill=line_color_fine, width=1)
        
        watermarked = Image.alpha_composite(image.convert('RGBA'), watermark)
        result_rgb = watermarked.convert('RGB')
        # Burn-in estrutural: altera levemente pixels sob a marca (dificulta remoção por IA)
        result_rgb = anti_ai_burnin(result_rgb, watermark, strength=1)
        return result_rgb
