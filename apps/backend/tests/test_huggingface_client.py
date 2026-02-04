"""Testes para HuggingFaceImageClient (processamento de imagem com IA)."""

import os
import tempfile
import pytest
from unittest.mock import patch, Mock
from PIL import Image
from io import BytesIO

from app.core.huggingface_client import (
    HuggingFaceImageClient,
    VALID_STYLES,
    STYLE_ENHANCE,
    STYLE_GRAYSCALE,
    STYLE_SEPIA,
)


def _make_jpeg_file(width=400, height=300):
    """Cria arquivo JPEG temporário e retorna o path."""
    img = Image.new("RGB", (width, height), color=(80, 120, 160))
    fd, path = tempfile.mkstemp(suffix=".jpg")
    try:
        img.save(path, format="JPEG", quality=85)
        os.close(fd)
        return path
    except Exception:
        os.close(fd)
        os.unlink(path)
        raise


class TestHuggingFaceImageClientInit:
    """Testes do construtor."""

    def test_init_without_token(self):
        """Sem token, has_auth=False."""
        client = HuggingFaceImageClient()
        assert client.has_auth is False
        assert client.api_token == ""

    def test_init_with_token(self):
        """Com token, has_auth=True."""
        client = HuggingFaceImageClient(api_token="hf_abc123")
        assert client.has_auth is True
        assert client.api_token == "hf_abc123"

    def test_init_strips_token(self):
        """Token com espaços é trimado."""
        client = HuggingFaceImageClient(api_token="  hf_xyz  ")
        assert client.api_token == "hf_xyz"


class TestHuggingFaceImageClientEditImage:
    """Testes de edit_image."""

    def test_edit_image_file_not_found(self):
        """Arquivo inexistente retorna success=False."""
        client = HuggingFaceImageClient()
        result = client.edit_image("/caminho/inexistente.jpg")
        assert result["success"] is False
        assert "error" in result
        assert "não encontrado" in result.get("error", "").lower() or "not found" in result.get("error", "").lower()

    def test_edit_image_invalid_style_falls_back_to_enhance(self):
        """Estilo inválido usa STYLE_ENHANCE."""
        path = _make_jpeg_file()
        try:
            client = HuggingFaceImageClient()
            result = client.edit_image(path, style="invalid_style")
            assert result["success"] is True
            assert result.get("edited_image_url")
            if os.path.exists(result["edited_image_url"]):
                os.unlink(result["edited_image_url"])
        finally:
            if os.path.exists(path):
                os.unlink(path)

    def test_edit_image_grayscale_pillow(self):
        """Estilo grayscale usa Pillow e retorna sucesso."""
        path = _make_jpeg_file()
        try:
            client = HuggingFaceImageClient()
            result = client.edit_image(path, style=STYLE_GRAYSCALE)
            assert result["success"] is True
            assert result.get("edited_image_url")
            out = result["edited_image_url"]
            if os.path.exists(out):
                os.unlink(out)
        finally:
            if os.path.exists(path):
                os.unlink(path)

    def test_edit_image_sepia_pillow(self):
        """Estilo sepia usa Pillow e retorna sucesso."""
        path = _make_jpeg_file()
        try:
            client = HuggingFaceImageClient()
            result = client.edit_image(path, style=STYLE_SEPIA)
            assert result["success"] is True
            assert result.get("edited_image_url")
            out = result["edited_image_url"]
            if os.path.exists(out):
                os.unlink(out)
        finally:
            if os.path.exists(path):
                os.unlink(path)

    def test_edit_image_enhance_no_auth_uses_pillow(self):
        """Sem token, enhance usa Pillow."""
        path = _make_jpeg_file()
        try:
            client = HuggingFaceImageClient()
            result = client.edit_image(path, style=STYLE_ENHANCE)
            assert result["success"] is True
            assert result.get("edited_image_url")
            out = result["edited_image_url"]
            if os.path.exists(out):
                os.unlink(out)
        finally:
            if os.path.exists(path):
                os.unlink(path)

    @patch("app.core.huggingface_client.httpx.Client")
    def test_edit_image_with_auth_hf_success(self, mock_httpx_class):
        """Com token e HF retornando 200, usa arquivo do HF."""
        path = _make_jpeg_file()
        out_path = None
        try:
            mock_response = Mock()
            mock_response.status_code = 200
            mock_response.content = Image.new("RGB", (100, 100)).tobytes()
            mock_client = Mock()
            mock_client.post.return_value = mock_response
            mock_httpx_class.return_value.__enter__.return_value = mock_client
            mock_httpx_class.return_value.__exit__.return_value = None

            client = HuggingFaceImageClient(api_token="hf_token")
            result = client.edit_image(path, style=STYLE_ENHANCE)
            out_path = result.get("edited_image_url")
            assert result["success"] is True
            assert out_path and os.path.exists(out_path)
        finally:
            if path and os.path.exists(path):
                os.unlink(path)
            if out_path and os.path.exists(out_path):
                os.unlink(out_path)

    @patch("app.core.huggingface_client.httpx.Client")
    def test_edit_image_hf_503_fallback_pillow(self, mock_httpx_class):
        """HF 503 faz fallback para Pillow."""
        path = _make_jpeg_file()
        try:
            mock_response = Mock()
            mock_response.status_code = 503
            mock_client = Mock()
            mock_client.post.return_value = mock_response
            mock_httpx_class.return_value.__enter__.return_value = mock_client
            mock_httpx_class.return_value.__exit__.return_value = None

            client = HuggingFaceImageClient(api_token="hf_token")
            result = client.edit_image(path, style=STYLE_ENHANCE)
            assert result["success"] is True
            assert result.get("edited_image_url")
            out = result["edited_image_url"]
            if os.path.exists(out):
                os.unlink(out)
        finally:
            if os.path.exists(path):
                os.unlink(path)


class TestConstants:
    """Testes das constantes."""

    def test_valid_styles(self):
        """VALID_STYLES contém enhance, grayscale, sepia."""
        assert STYLE_ENHANCE in VALID_STYLES
        assert STYLE_GRAYSCALE in VALID_STYLES
        assert STYLE_SEPIA in VALID_STYLES
        assert len(VALID_STYLES) == 3
