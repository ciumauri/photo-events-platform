"""Testes para schemas Pydantic"""

import pytest
from datetime import datetime
from uuid import uuid4

from app.schemas.user import UserBase, UserCreate, UserResponse, UserLogin
from app.schemas.album import AlbumBase, AlbumCreate, AlbumResponse
from app.models.user import UserRole
from app.models.album import AlbumStatus


class TestUserSchemas:
    """Testes para schemas de User"""

    def test_user_base(self):
        """Testa UserBase"""
        data = {
            "email": "test@example.com",
            "role": UserRole.CLIENT,
        }
        user = UserBase(**data)
        assert user.email == "test@example.com"
        assert user.role == UserRole.CLIENT

    def test_user_create(self):
        """Testa UserCreate"""
        data = {
            "email": "test@example.com",
            "password": "password123",
        }
        user = UserCreate(**data)
        assert user.email == "test@example.com"
        assert user.password == "password123"

    def test_user_response(self):
        """Testa UserResponse"""
        data = {
            "id": uuid4(),
            "email": "test@example.com",
            "role": UserRole.CLIENT,
            "created_at": datetime.now(),
        }
        user = UserResponse(**data)
        assert user.email == "test@example.com"
        assert user.role == UserRole.CLIENT

    def test_user_login(self):
        """Testa UserLogin"""
        data = {
            "email": "test@example.com",
            "password": "password123",
        }
        login = UserLogin(**data)
        assert login.email == "test@example.com"
        assert login.password == "password123"


class TestAlbumSchemas:
    """Testes para schemas de Album"""

    def test_album_base(self):
        """Testa AlbumBase"""
        data = {
            "name": "Test Album",
            "date": datetime.now(),
            "status": AlbumStatus.PUBLISHED,
        }
        album = AlbumBase(**data)
        assert album.name == "Test Album"
        assert album.status == AlbumStatus.PUBLISHED

    def test_album_base_default_status(self):
        """Testa AlbumBase com status padrão"""
        data = {
            "name": "Test Album",
            "date": datetime.now(),
        }
        album = AlbumBase(**data)
        assert album.status == AlbumStatus.DRAFT

    def test_album_create(self):
        """Testa AlbumCreate"""
        data = {
            "name": "Test Album",
            "date": datetime.now(),
            "status": AlbumStatus.PUBLISHED,
        }
        album = AlbumCreate(**data)
        assert album.name == "Test Album"
        assert album.status == AlbumStatus.PUBLISHED

    def test_album_response(self):
        """Testa AlbumResponse"""
        album_id = uuid4()
        photographer_id = uuid4()
        data = {
            "id": album_id,
            "photographer_id": photographer_id,
            "name": "Test Album",
            "date": datetime.now(),
            "status": AlbumStatus.PUBLISHED,
            "created_at": datetime.now(),
        }
        album = AlbumResponse(**data)
        assert album.id == album_id
        assert album.photographer_id == photographer_id
        assert album.name == "Test Album"
        assert album.status == AlbumStatus.PUBLISHED

    def test_album_response_from_model(self, sample_album):
        """Testa criação de AlbumResponse a partir de modelo"""
        response = AlbumResponse.model_validate(sample_album)
        assert response.id == sample_album.id
        assert response.name == sample_album.name
        assert response.photographer_id == sample_album.photographer_id
