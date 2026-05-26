"""
Serviço para aplicar marca d'água em imagens (preview público / demonstração).

A versão para o bucket não precisa ser full-res: reduzimos o maior lado para
compressão JPEG eficiente e ficheiros menores que o original.
"""

from io import BytesIO
from PIL import Image, ImageDraw, ImageFont

from app.services.image_orientation import open_image_with_exif_orientation

# Preview web: bastam ~1600px no maior lado; JPEG com mais artefatos = menos MB.
DEMO_WATERMARK_MAX_EDGE = 1680
DEMO_WATERMARK_JPEG_QUALITY = 70


class WatermarkService:
    """Serviço para aplicar marca d'água em imagens"""

    def apply_watermark(self, image_bytes: bytes, max_edge: int = DEMO_WATERMARK_MAX_EDGE) -> bytes:
        """
        Aplica marca d'água pesada na imagem (resolução limitada para demo).

        Args:
            image_bytes: Conteúdo da imagem em bytes
            max_edge: Limite do maior lado (px) antes da marca; reduz tamanho em disco vs original.

        Returns:
            Imagem com marca d'água em bytes
        """
        image = open_image_with_exif_orientation(image_bytes)

        # Converter para RGBA se necessário
        if image.mode != "RGBA":
            image = image.convert("RGBA")

        width, height = image.size
        if max_edge > 0:
            mw = max(width, height)
            if mw > max_edge:
                scale = max_edge / float(mw)
                width = max(1, int(round(width * scale)))
                height = max(1, int(round(height * scale)))
                image = image.resize((width, height), Image.Resampling.LANCZOS)

        # Escala visual estável entre 16:9 e 9:16: usar o menor lado (não a altura).
        # Ex.: 1680×945 e 945×1680 → short=945 → mesma tipografia e densidade de grelha.
        short_edge = min(width, height)

        def _font_px(pct: float, lo: int = 10, hi: int = 96) -> int:
            return max(lo, min(hi, int(round(short_edge * pct))))

        # Criar camada de marca d'água
        watermark = Image.new('RGBA', (width, height), (0, 0, 0, 0))
        draw = ImageDraw.Draw(watermark)
        
        # Configurações da marca d'água
        watermark_opacity = 180  # 0-255, quanto maior, mais opaco
        text_color = (255, 255, 255, watermark_opacity)  # Branco semi-transparente
        line_color = (255, 255, 255, 100)  # Linhas brancas mais transparentes
        
        # Tentar carregar fonte, usar padrão se não encontrar
        sz_lg, sz_md, sz_sm = _font_px(0.048, 14, 88), _font_px(0.032, 12, 64), _font_px(0.024, 10, 48)
        try:
            # Tentar usar fonte padrão do sistema Linux
            font_large = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", sz_lg)
            font_medium = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", sz_md)
            font_small = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", sz_sm)
        except OSError:
            try:
                # Fallback para outras fontes comuns
                font_large = ImageFont.truetype("/System/Library/Fonts/Helvetica.ttc", sz_lg)
                font_medium = ImageFont.truetype("/System/Library/Fonts/Helvetica.ttc", sz_md)
                font_small = ImageFont.truetype("/System/Library/Fonts/Helvetica.ttc", sz_sm)
            except OSError:
                # Usar fonte padrão do PIL
                font_large = ImageFont.load_default()
                font_medium = ImageFont.load_default()
                font_small = ImageFont.load_default()
        
        # 1. Linhas diagonais em toda a imagem (espaçamento proporcional ao menor lado)
        line_spacing = max(14, int(short_edge * 0.028))
        line_width = max(1, min(3, short_edge // 320))
        for i in range(-height, width + height, line_spacing):
            # Linha diagonal principal
            draw.line([(i, 0), (i + height, height)], fill=line_color, width=line_width)
            # Linha diagonal secundária (sentido oposto)
            draw.line([(i, height), (i + height, 0)], fill=line_color, width=line_width)
        
        # 2. Texto "#PROIBIDO REPRODUÇÃO" repetido várias vezes (rotacionado)
        prohibited_text = "#PROIBIDO REPRODUÇÃO"
        text_positions = [
            (width * 0.1, height * 0.1),  # Topo esquerdo
            (width * 0.7, height * 0.15),  # Topo direito
            (width * 0.15, height * 0.5),  # Meio esquerdo
            (width * 0.65, height * 0.55),  # Meio direito
            (width * 0.1, height * 0.9),  # Baixo esquerdo
        ]
        
        for x, y in text_positions:
            # Criar texto em imagem separada para rotacionar
            text_bbox = draw.textbbox((0, 0), prohibited_text, font=font_medium)
            text_w = text_bbox[2] - text_bbox[0]
            text_h = text_bbox[3] - text_bbox[1]
            text_img = Image.new('RGBA', (int(text_w * 1.5), int(text_h * 1.5)), (0, 0, 0, 0))
            text_draw = ImageDraw.Draw(text_img)
            text_draw.text((text_w * 0.25, text_h * 0.25), prohibited_text, fill=text_color, font=font_medium)
            text_img = text_img.rotate(-30, expand=True, fillcolor=(0, 0, 0, 0))
            # Colar na posição correta
            paste_x = int(x - text_img.width // 2)
            paste_y = int(y - text_img.height // 2)
            watermark.paste(text_img, (paste_x, paste_y), text_img)
        
        # 3. Barras verticais com "PARA USO EXCLUSIVO" (largura derivada do menor lado — igual em 16:9 e 9:16)
        exclusive_text = "PARA USO EXCLUSIVO"
        bar_width = max(1, min(int(short_edge * 0.11), width // 3))
        bar_height = height
        
        # Barra esquerda
        bar_left = Image.new('RGBA', (bar_width, bar_height), (0, 0, 255, 150))  # Azul semi-transparente
        bar_draw_left = ImageDraw.Draw(bar_left)
        # Texto vertical na barra
        text_bbox = bar_draw_left.textbbox((0, 0), exclusive_text, font=font_small)
        text_width = text_bbox[2] - text_bbox[0]
        text_height = text_bbox[3] - text_bbox[1]
        # Rotacionar texto 90 graus
        text_img_left = Image.new('RGBA', (text_height, text_width), (0, 0, 0, 0))
        text_draw_left = ImageDraw.Draw(text_img_left)
        text_draw_left.text((0, 0), exclusive_text, fill=(255, 255, 255, 255), font=font_small)
        text_img_left = text_img_left.rotate(90, expand=True, fillcolor=(0, 0, 0, 0))
        # Centralizar na barra
        paste_x = (bar_width - text_img_left.width) // 2
        paste_y = (bar_height - text_img_left.height) // 2
        bar_left.paste(text_img_left, (paste_x, paste_y), text_img_left)
        watermark.paste(bar_left, (0, 0), bar_left)
        
        # Barra direita
        bar_right = Image.new('RGBA', (bar_width, bar_height), (0, 0, 255, 150))
        bar_draw_right = ImageDraw.Draw(bar_right)
        text_img_right = Image.new('RGBA', (text_height, text_width), (0, 0, 0, 0))
        text_draw_right = ImageDraw.Draw(text_img_right)
        text_draw_right.text((0, 0), exclusive_text, fill=(255, 255, 255, 255), font=font_small)
        text_img_right = text_img_right.rotate(90, expand=True, fillcolor=(0, 0, 0, 0))
        paste_x = (bar_width - text_img_right.width) // 2
        paste_y = (bar_height - text_img_right.height) // 2
        bar_right.paste(text_img_right, (paste_x, paste_y), text_img_right)
        watermark.paste(bar_right, (width - bar_width, 0), bar_right)
        
        # 4. Texto "VALORIZE O FOTÓGRAFO" no canto inferior direito (diagonal)
        photographer_text = "VALORIZE O FOTÓGRAFO"
        text_bbox_photog = draw.textbbox((0, 0), photographer_text, font=font_medium)
        text_w_photog = text_bbox_photog[2] - text_bbox_photog[0]
        text_h_photog = text_bbox_photog[3] - text_bbox_photog[1]
        text_img_photog = Image.new('RGBA', (int(text_w_photog * 1.5), int(text_h_photog * 1.5)), (0, 0, 0, 0))
        text_draw_photog = ImageDraw.Draw(text_img_photog)
        text_draw_photog.text((text_w_photog * 0.25, text_h_photog * 0.25), photographer_text, fill=text_color, font=font_medium)
        text_img_photog = text_img_photog.rotate(-30, expand=True, fillcolor=(0, 0, 0, 0))
        paste_x_photog = int(width * 0.6 - text_img_photog.width // 2)
        paste_y_photog = int(height * 0.85 - text_img_photog.height // 2)
        watermark.paste(text_img_photog, (paste_x_photog, paste_y_photog), text_img_photog)
        
        # 5. Combinar marca d'água com imagem original
        watermarked = Image.alpha_composite(image, watermark)
        
        # Converter de volta para RGB (remover canal alpha para JPEG)
        if watermarked.mode == 'RGBA':
            rgb_image = Image.new('RGB', watermarked.size, (255, 255, 255))
            rgb_image.paste(watermarked, mask=watermarked.split()[3])
            watermarked = rgb_image
        else:
            watermarked = watermarked.convert('RGB')
        
        # Burn-in estrutural: dificulta remoção por IA (inpainting)
        from app.services.watermark_utils import anti_ai_burnin
        watermarked = anti_ai_burnin(watermarked, watermark, strength=1)
        
        # JPEG agressivo: preview demonstrativo (menor que original na maior parte dos casos)
        output = BytesIO()
        watermarked.save(
            output,
            format="JPEG",
            quality=DEMO_WATERMARK_JPEG_QUALITY,
            optimize=True,
            progressive=True,
            subsampling=2,
        )
        output.seek(0)

        return output.getvalue()
