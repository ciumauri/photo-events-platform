"""
Serviço para gerar miniaturas degradadas com watermark leve
"""

from io import BytesIO
from PIL import Image, ImageDraw, ImageFont
from typing import BinaryIO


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
        # Abrir imagem
        image = Image.open(BytesIO(image_bytes))
        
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
        
        # Salvar com compressão alta (qualidade baixa)
        output = BytesIO()
        thumbnail.save(output, format='JPEG', quality=quality, optimize=True)
        output.seek(0)
        
        return output.getvalue()
    
    def _apply_light_watermark(self, image: Image.Image) -> Image.Image:
        """
        Aplica watermark leve na miniatura (mais sutil que o preview)
        
        Args:
            image: Imagem PIL
            
        Returns:
            Imagem com watermark leve
        """
        width, height = image.size
        
        # Criar camada de watermark leve
        watermark = Image.new('RGBA', (width, height), (0, 0, 0, 0))
        draw = ImageDraw.Draw(watermark)
        
        # Watermark mais leve (opacidade menor)
        watermark_opacity = 80  # Mais transparente que o preview
        text_color = (255, 255, 255, watermark_opacity)
        
        # Tentar carregar fonte
        try:
            font_size = max(int(height * 0.04), 12)  # Menor que o preview
            font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", font_size)
        except:
            try:
                font = ImageFont.truetype("/System/Library/Fonts/Helvetica.ttc", font_size)
            except:
                font = ImageFont.load_default()
        
        # Texto "Registraaê" rotacionado no centro (mais sutil)
        text = "Registraaê"
        text_bbox = draw.textbbox((0, 0), text, font=font)
        text_w = text_bbox[2] - text_bbox[0]
        text_h = text_bbox[3] - text_bbox[1]
        
        # Criar texto em imagem separada para rotacionar
        text_img = Image.new('RGBA', (int(text_w * 1.5), int(text_h * 1.5)), (0, 0, 0, 0))
        text_draw = ImageDraw.Draw(text_img)
        text_draw.text((text_w * 0.25, text_h * 0.25), text, fill=text_color, font=font)
        text_img = text_img.rotate(-30, expand=True, fillcolor=(0, 0, 0, 0))
        
        # Centralizar na imagem
        paste_x = (width - text_img.width) // 2
        paste_y = (height - text_img.height) // 2
        watermark.paste(text_img, (paste_x, paste_y), text_img)
        
        # Padrão diagonal sutil
        line_color = (255, 255, 255, 30)  # Muito transparente
        line_spacing = 80
        for i in range(-height, width + height, line_spacing):
            draw.line([(i, 0), (i + height, height)], fill=line_color, width=1)
        
        # Combinar watermark com imagem
        watermarked = Image.alpha_composite(image.convert('RGBA'), watermark)
        
        # Converter de volta para RGB
        return watermarked.convert('RGB')
