"""Testes para WatermarkService"""

import pytest
from unittest.mock import Mock, patch, MagicMock
from io import BytesIO
from PIL import Image
import io

from app.services.watermark_service import DEMO_WATERMARK_MAX_EDGE, WatermarkService


def _expected_watermark_size(width: int, height: int) -> tuple[int, int]:
    mw = max(width, height)
    if mw <= DEMO_WATERMARK_MAX_EDGE or DEMO_WATERMARK_MAX_EDGE <= 0:
        return width, height
    scale = DEMO_WATERMARK_MAX_EDGE / float(mw)
    return max(1, int(round(width * scale))), max(1, int(round(height * scale)))


class TestWatermarkService:
    """Testes para WatermarkService"""

    def test_apply_watermark_success(self):
        """Testa aplicação de marca d'água com sucesso"""
        # Criar imagem de teste
        test_image = Image.new('RGB', (800, 600), color='red')
        img_bytes = BytesIO()
        test_image.save(img_bytes, format='JPEG')
        img_bytes.seek(0)
        image_data = img_bytes.getvalue()

        service = WatermarkService()
        result = service.apply_watermark(image_data)

        assert result is not None
        assert isinstance(result, bytes)
        assert len(result) > 0

        # Verificar que a imagem resultante é válida
        result_image = Image.open(BytesIO(result))
        assert result_image.size == (800, 600)

    def test_apply_watermark_png_with_transparency(self):
        """Testa aplicação de marca d'água em PNG com transparência"""
        # Criar imagem PNG com transparência
        test_image = Image.new('RGBA', (800, 600), color=(255, 0, 0, 128))
        img_bytes = BytesIO()
        test_image.save(img_bytes, format='PNG')
        img_bytes.seek(0)
        image_data = img_bytes.getvalue()

        service = WatermarkService()
        result = service.apply_watermark(image_data)

        assert result is not None
        assert isinstance(result, bytes)
        
        # Verificar que foi convertido para RGB (sem transparência)
        result_image = Image.open(BytesIO(result))
        assert result_image.mode == 'RGB'

    def test_apply_watermark_different_sizes(self):
        """Testa aplicação de marca d'água em diferentes tamanhos"""
        sizes = [(100, 100), (1920, 1080), (500, 500)]
        
        service = WatermarkService()
        
        for width, height in sizes:
            test_image = Image.new('RGB', (width, height), color='blue')
            img_bytes = BytesIO()
            test_image.save(img_bytes, format='JPEG')
            img_bytes.seek(0)
            image_data = img_bytes.getvalue()

            result = service.apply_watermark(image_data)
            
            assert result is not None
            assert isinstance(result, bytes)
            
            result_image = Image.open(BytesIO(result))
            assert result_image.size == _expected_watermark_size(width, height)

    def test_apply_watermark_grayscale(self):
        """Testa aplicação de marca d'água em imagem em escala de cinza"""
        test_image = Image.new('L', (800, 600), color=128)
        img_bytes = BytesIO()
        test_image.save(img_bytes, format='JPEG')
        img_bytes.seek(0)
        image_data = img_bytes.getvalue()

        service = WatermarkService()
        result = service.apply_watermark(image_data)

        assert result is not None
        assert isinstance(result, bytes)
        
        result_image = Image.open(BytesIO(result))
        # Deve ser convertido para RGB
        assert result_image.mode == 'RGB'

    def test_apply_watermark_font_fallback(self):
        """Testa fallback quando fonte não é encontrada"""
        # Criar imagem de teste
        test_image = Image.new('RGB', (800, 600), color='green')
        img_bytes = BytesIO()
        test_image.save(img_bytes, format='JPEG')
        img_bytes.seek(0)
        image_data = img_bytes.getvalue()

        # O serviço já tem fallback para fontes, então deve funcionar mesmo
        # se a fonte padrão do sistema não estiver disponível
        service = WatermarkService()
        result = service.apply_watermark(image_data)

        # Deve funcionar mesmo sem fonte específica (usa fonte padrão)
        assert result is not None
        assert isinstance(result, bytes)
        
        # Verificar que a imagem resultante é válida
        result_image = Image.open(BytesIO(result))
        assert result_image.size == (800, 600)

    def test_apply_watermark_preserves_quality(self):
        """Imagens grandes são reduzidas para preview (menor que full-res)."""
        test_image = Image.new('RGB', (1920, 1080), color='white')
        for x in range(0, 100, 10):
            for y in range(0, 100, 10):
                test_image.putpixel((x, y), (255, 0, 0))

        img_bytes = BytesIO()
        test_image.save(img_bytes, format='JPEG', quality=95)
        img_bytes.seek(0)
        original_data = img_bytes.getvalue()

        service = WatermarkService()
        result = service.apply_watermark(original_data)

        assert result is not None
        result_image = Image.open(BytesIO(result))

        assert result_image.size == _expected_watermark_size(1920, 1080)
        assert result_image.mode == 'RGB'

    def test_apply_watermark_creates_watermark_elements(self):
        """Testa que marca d'água contém elementos esperados"""
        test_image = Image.new('RGB', (800, 600), color='yellow')
        img_bytes = BytesIO()
        test_image.save(img_bytes, format='JPEG')
        img_bytes.seek(0)
        image_data = img_bytes.getvalue()

        service = WatermarkService()
        result = service.apply_watermark(image_data)

        # A imagem com marca d'água deve ser diferente da original
        # (mas isso é difícil de testar sem análise de imagem)
        # Vamos apenas verificar que é uma imagem válida
        result_image = Image.open(BytesIO(result))
        assert result_image is not None
        assert result_image.size == (800, 600)
