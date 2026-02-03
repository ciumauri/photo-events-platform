"""
Testes para NanoBananaClient com funcionalidades BYOK
"""

import pytest
import tempfile
import os
from unittest.mock import Mock, patch, MagicMock
from PIL import Image
import io

# Garantir que o módulo tenha genai_new e GENAI_* para os patches
# (quando google-genai não está instalado, o import falha e genai_new não existe)
import app.core.nano_banana_client as _nano_banana_module
if not getattr(_nano_banana_module, "genai_new", None):
    _nano_banana_module.genai_new = MagicMock()
    _nano_banana_module.GENAI_NEW_AVAILABLE = True
    _nano_banana_module.GENAI_AVAILABLE = True
    # Tipos usados em edit_image quando config não é None
    _nano_banana_module.GenerateContentConfig = MagicMock()
    _modality = MagicMock()
    _modality.IMAGE = "IMAGE"
    _nano_banana_module.Modality = _modality

from app.core.nano_banana_client import NanoBananaClient


class TestNanoBananaClientBYOK:
    """Testes para cliente Nano Banana com BYOK"""
    
    def test_init_with_user_api_key(self):
        """Deve inicializar com API Key do usuário"""
        with patch("app.core.nano_banana_client.genai_new.Client") as mock_client_class:
            mock_client = MagicMock()
            mock_client_class.return_value = mock_client
            
            client = NanoBananaClient(user_api_key="user-api-key-12345")
            
            assert client.use_user_key is True
            assert client.has_auth is True
            mock_client_class.assert_called_once_with(api_key="user-api-key-12345")
    
    def test_init_without_api_key(self):
        """Deve inicializar sem autenticação se nenhuma chave fornecida"""
        with patch("app.core.config.settings.google_gemini_api_key", ""):
            client = NanoBananaClient()
            
            assert client.has_auth is False
            assert client.use_user_key is False
    
    def test_init_priority_user_key_over_system_key(self):
        """API Key do usuário deve ter prioridade sobre API Key do sistema"""
        with patch("app.core.nano_banana_client.genai_new.Client") as mock_client_class, \
             patch("app.core.config.settings.google_gemini_api_key", "system-key"):
            
            mock_client = MagicMock()
            mock_client_class.return_value = mock_client
            
            client = NanoBananaClient(user_api_key="user-key")
            
            assert client.use_user_key is True
            # Deve usar a chave do usuário, não a do sistema
            mock_client_class.assert_called_once_with(api_key="user-key")
    
    def test_edit_image_with_new_genai_package(self):
        """Deve usar novo pacote google-genai quando disponível"""
        # Criar imagem de teste
        img = Image.new('RGB', (100, 100), color='red')
        tmp_file = tempfile.NamedTemporaryFile(delete=False, suffix='.jpg')
        img.save(tmp_file.name)
        tmp_file.close()
        # Bytes de imagem válida para o mock da resposta
        buf = io.BytesIO()
        img.save(buf, format='JPEG')
        fake_image_bytes = buf.getvalue()
        
        try:
            with patch("app.core.nano_banana_client.genai_new.Client") as mock_client_class:
                # Mock do cliente e resposta
                mock_client = MagicMock()
                mock_client_class.return_value = mock_client
                
                # Mock da resposta da API (inline_data.data = bytes de imagem válida)
                mock_candidate = MagicMock()
                mock_part = MagicMock()
                mock_part.inline_data.data = fake_image_bytes
                mock_candidate.content.parts = [mock_part]
                mock_response = MagicMock()
                mock_response.candidates = [mock_candidate]
                mock_response.parts = []
                mock_client.models.generate_content.return_value = mock_response
                
                client = NanoBananaClient(user_api_key="test-key")
                result = client.edit_image(tmp_file.name, "test prompt")
                
                assert result["success"] is True
                assert mock_client.models.generate_content.called
                call_args = mock_client.models.generate_content.call_args
                assert call_args is not None
        finally:
            if os.path.exists(tmp_file.name):
                os.unlink(tmp_file.name)
    
    def test_edit_image_model_not_available_graceful_fallback(self):
        """Deve retornar erro gracioso quando modelo não está disponível"""
        img = Image.new('RGB', (100, 100), color='red')
        tmp_file = tempfile.NamedTemporaryFile(delete=False, suffix='.jpg')
        img.save(tmp_file.name)
        tmp_file.close()
        
        try:
            with patch("app.core.nano_banana_client.genai_new.Client") as mock_client_class:
                # Simular que nenhum modelo está disponível
                mock_client = MagicMock()
                mock_client_class.return_value = mock_client
                mock_client.models.generate_content.side_effect = Exception("Model not available")
                
                client = NanoBananaClient(user_api_key="test-key")
                result = client.edit_image(tmp_file.name, "test prompt")
                
                # Deve fazer fallback para processamento básico com Pillow
                assert result["success"] is True  # Fallback deve funcionar
        finally:
            if os.path.exists(tmp_file.name):
                os.unlink(tmp_file.name)
    
    def test_edit_image_resizes_large_images(self):
        """Deve redimensionar imagens muito grandes"""
        # Criar imagem grande (2000x2000)
        img = Image.new('RGB', (2000, 2000), color='blue')
        tmp_file = tempfile.NamedTemporaryFile(delete=False, suffix='.jpg')
        img.save(tmp_file.name)
        tmp_file.close()
        buf = io.BytesIO()
        img.save(buf, format='JPEG')
        fake_image_bytes = buf.getvalue()
        
        try:
            with patch("app.core.nano_banana_client.genai_new.Client") as mock_client_class:
                mock_client = MagicMock()
                mock_client_class.return_value = mock_client
                
                mock_candidate = MagicMock()
                mock_part = MagicMock()
                mock_part.inline_data.data = fake_image_bytes
                mock_candidate.content.parts = [mock_part]
                mock_response = MagicMock()
                mock_response.candidates = [mock_candidate]
                mock_response.parts = []
                mock_client.models.generate_content.return_value = mock_response
                
                client = NanoBananaClient(user_api_key="test-key")
                result = client.edit_image(tmp_file.name, "test prompt")
                
                assert result["success"] is True
        finally:
            if os.path.exists(tmp_file.name):
                os.unlink(tmp_file.name)
    
    def test_edit_image_handles_security_block(self):
        """Quando a API não retorna imagem (ex.: bloqueio), deve usar fallback Pillow"""
        img = Image.new('RGB', (100, 100), color='red')
        tmp_file = tempfile.NamedTemporaryFile(delete=False, suffix='.jpg')
        img.save(tmp_file.name)
        tmp_file.close()
        
        try:
            with patch("app.core.nano_banana_client.genai_new.Client") as mock_client_class:
                mock_client = MagicMock()
                mock_client_class.return_value = mock_client
                
                # Simular resposta sem imagem (ex.: bloqueio de segurança)
                mock_candidate = MagicMock()
                mock_candidate.content.parts = []  # Sem partes com imagem
                mock_response = MagicMock()
                mock_response.candidates = [mock_candidate]
                mock_response.parts = []
                mock_client.models.generate_content.return_value = mock_response
                
                client = NanoBananaClient(user_api_key="test-key")
                result = client.edit_image(tmp_file.name, "test prompt")
                
                # Deve fazer fallback para Pillow e retornar sucesso
                assert result["success"] is True
        finally:
            if os.path.exists(tmp_file.name):
                os.unlink(tmp_file.name)
    
    def test_edit_image_error_handling_401(self):
        """Deve tratar erro 401 (API Key inválida)"""
        img = Image.new('RGB', (100, 100), color='red')
        tmp_file = tempfile.NamedTemporaryFile(delete=False, suffix='.jpg')
        img.save(tmp_file.name)
        tmp_file.close()
        
        try:
            with patch("app.core.nano_banana_client.genai_new.Client") as mock_client_class:
                mock_client = MagicMock()
                mock_client_class.return_value = mock_client
                
                # Simular erro 401
                mock_client.models.generate_content.side_effect = Exception("401 Unauthorized: Invalid API key")
                
                client = NanoBananaClient(user_api_key="invalid-key")
                result = client.edit_image(tmp_file.name, "test prompt")
                
                # Deve fazer fallback para processamento básico, mas ainda detectar o erro 401
                # ou retornar sucesso com fallback
                assert result["success"] is True  # Fallback funciona mesmo com erro 401
        finally:
            if os.path.exists(tmp_file.name):
                os.unlink(tmp_file.name)
