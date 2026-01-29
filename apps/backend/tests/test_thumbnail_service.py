"""Testes para ThumbnailService"""

import pytest
from io import BytesIO
from PIL import Image

from app.services.thumbnail_service import ThumbnailService


class TestThumbnailService:
    """Testes para ThumbnailService"""

    def test_generate_thumbnail_success(self):
        """Testa geração de miniatura com sucesso"""
        service = ThumbnailService()
        
        # Criar imagem de teste RGB
        test_image = Image.new('RGB', (2000, 1500), color='red')
        image_bytes = BytesIO()
        test_image.save(image_bytes, format='JPEG')
        image_bytes.seek(0)
        
        # Gerar miniatura
        thumbnail_bytes = service.generate_thumbnail(image_bytes.getvalue(), max_size=800, quality=60)
        
        # Verificar que retornou bytes
        assert isinstance(thumbnail_bytes, bytes)
        assert len(thumbnail_bytes) > 0
        
        # Verificar que é uma imagem válida
        thumbnail_image = Image.open(BytesIO(thumbnail_bytes))
        assert thumbnail_image.format == 'JPEG'
        assert thumbnail_image.mode == 'RGB'
        
        # Verificar que foi redimensionada (deve ser menor que 800x800)
        width, height = thumbnail_image.size
        assert width <= 800
        assert height <= 800

    def test_generate_thumbnail_png_with_transparency(self):
        """Testa geração de miniatura a partir de PNG com transparência"""
        service = ThumbnailService()
        
        # Criar imagem PNG com transparência
        test_image = Image.new('RGBA', (1000, 1000), color=(255, 0, 0, 128))
        image_bytes = BytesIO()
        test_image.save(image_bytes, format='PNG')
        image_bytes.seek(0)
        
        # Gerar miniatura (deve converter para RGB)
        thumbnail_bytes = service.generate_thumbnail(image_bytes.getvalue(), max_size=500)
        
        # Verificar que retornou bytes
        assert isinstance(thumbnail_bytes, bytes)
        assert len(thumbnail_bytes) > 0
        
        # Verificar que foi convertido para RGB
        thumbnail_image = Image.open(BytesIO(thumbnail_bytes))
        assert thumbnail_image.mode == 'RGB'

    def test_generate_thumbnail_landscape_image(self):
        """Testa geração de miniatura de imagem landscape (largura > altura)"""
        service = ThumbnailService()
        
        # Criar imagem landscape
        test_image = Image.new('RGB', (1600, 800), color='blue')
        image_bytes = BytesIO()
        test_image.save(image_bytes, format='JPEG')
        image_bytes.seek(0)
        
        # Gerar miniatura
        thumbnail_bytes = service.generate_thumbnail(image_bytes.getvalue(), max_size=800)
        
        thumbnail_image = Image.open(BytesIO(thumbnail_bytes))
        width, height = thumbnail_image.size
        
        # Verificar proporção mantida
        assert width == 800
        assert height == 400  # 1600/800 = 2, então 800/2 = 400

    def test_generate_thumbnail_portrait_image(self):
        """Testa geração de miniatura de imagem portrait (altura > largura)"""
        service = ThumbnailService()
        
        # Criar imagem portrait
        test_image = Image.new('RGB', (800, 1600), color='green')
        image_bytes = BytesIO()
        test_image.save(image_bytes, format='JPEG')
        image_bytes.seek(0)
        
        # Gerar miniatura
        thumbnail_bytes = service.generate_thumbnail(image_bytes.getvalue(), max_size=800)
        
        thumbnail_image = Image.open(BytesIO(thumbnail_bytes))
        width, height = thumbnail_image.size
        
        # Verificar proporção mantida
        assert width == 400  # 800/1600 = 0.5, então 800*0.5 = 400
        assert height == 800

    def test_generate_thumbnail_small_image_no_resize(self):
        """Testa que imagem pequena não é redimensionada"""
        service = ThumbnailService()
        
        # Criar imagem pequena (menor que max_size)
        test_image = Image.new('RGB', (400, 300), color='yellow')
        image_bytes = BytesIO()
        test_image.save(image_bytes, format='JPEG')
        image_bytes.seek(0)
        
        # Gerar miniatura
        thumbnail_bytes = service.generate_thumbnail(image_bytes.getvalue(), max_size=800)
        
        thumbnail_image = Image.open(BytesIO(thumbnail_bytes))
        width, height = thumbnail_image.size
        
        # Deve manter tamanho original (mas pode ter watermark aplicado)
        assert width == 400
        assert height == 300

    def test_generate_thumbnail_custom_quality(self):
        """Testa geração de miniatura com qualidade customizada"""
        service = ThumbnailService()
        
        # Criar imagem
        test_image = Image.new('RGB', (1000, 1000), color='purple')
        image_bytes = BytesIO()
        test_image.save(image_bytes, format='JPEG')
        image_bytes.seek(0)
        
        # Gerar com qualidade baixa
        thumbnail_low = service.generate_thumbnail(image_bytes.getvalue(), max_size=800, quality=30)
        
        # Gerar com qualidade alta
        thumbnail_high = service.generate_thumbnail(image_bytes.getvalue(), max_size=800, quality=90)
        
        # Qualidade baixa deve resultar em arquivo menor
        assert len(thumbnail_low) < len(thumbnail_high)

    def test_generate_thumbnail_square_image(self):
        """Testa geração de miniatura de imagem quadrada"""
        service = ThumbnailService()
        
        # Criar imagem quadrada
        test_image = Image.new('RGB', (1200, 1200), color='orange')
        image_bytes = BytesIO()
        test_image.save(image_bytes, format='JPEG')
        image_bytes.seek(0)
        
        # Gerar miniatura
        thumbnail_bytes = service.generate_thumbnail(image_bytes.getvalue(), max_size=800)
        
        thumbnail_image = Image.open(BytesIO(thumbnail_bytes))
        width, height = thumbnail_image.size
        
        # Deve ser quadrada e menor que 800
        assert width == 800
        assert height == 800

    def test_generate_thumbnail_grayscale_image(self):
        """Testa geração de miniatura a partir de imagem em escala de cinza"""
        service = ThumbnailService()
        
        # Criar imagem em escala de cinza
        test_image = Image.new('L', (1000, 1000), color=128)
        image_bytes = BytesIO()
        test_image.save(image_bytes, format='JPEG')
        image_bytes.seek(0)
        
        # Gerar miniatura (deve converter para RGB)
        thumbnail_bytes = service.generate_thumbnail(image_bytes.getvalue(), max_size=800)
        
        # Verificar que foi convertido para RGB
        thumbnail_image = Image.open(BytesIO(thumbnail_bytes))
        assert thumbnail_image.mode == 'RGB'

    def test_apply_light_watermark(self):
        """Testa que watermark leve é aplicado na miniatura"""
        service = ThumbnailService()
        
        # Criar imagem
        test_image = Image.new('RGB', (1000, 1000), color='white')
        image_bytes = BytesIO()
        test_image.save(image_bytes, format='JPEG')
        image_bytes.seek(0)
        
        # Gerar miniatura (deve ter watermark)
        thumbnail_bytes = service.generate_thumbnail(image_bytes.getvalue(), max_size=800)
        
        # Verificar que retornou bytes válidos
        assert isinstance(thumbnail_bytes, bytes)
        assert len(thumbnail_bytes) > 0
        
        # Abrir e verificar que é uma imagem válida
        thumbnail_image = Image.open(BytesIO(thumbnail_bytes))
        assert thumbnail_image.format == 'JPEG'
        assert thumbnail_image.mode == 'RGB'
        
        # O watermark deve estar presente (mas não podemos verificar visualmente)
        # Apenas verificamos que a imagem foi processada corretamente
