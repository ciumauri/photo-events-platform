"""
Configuração do Pytest para testes
"""

import os
import pytest
from unittest.mock import Mock

# Configurar environment para testes
os.environ["DATABASE_URL"] = "sqlite:///:memory:"
os.environ["DEBUG"] = "true"
os.environ["GOOGLE_GEMINI_API_KEY"] = "test-key"


@pytest.fixture
def test_user():
    """Usuário de teste"""
    user = Mock()
    user.id = "test-user-id"
    user.email = "test@example.com"
    user.role = "PHOTOGRAPHER"
    user.is_blocked = False
    return user


@pytest.fixture
def test_photo():
    """Foto de teste"""
    photo = Mock()
    photo.id = "test-photo-id"
    photo.album_id = "test-album-id"
    photo.original_path = "/photos/original/test.jpg"
    photo.watermark_path = "/photos/watermark/test.jpg"
    return photo


@pytest.fixture
def test_album():
    """Álbum de teste"""
    album = Mock()
    album.id = "test-album-id"
    album.photographer_id = "test-user-id"
    album.name = "Test Album"
    album.status = "PUBLISHED"
    return album
