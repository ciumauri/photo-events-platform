"""Testes para schemas Pydantic"""

import pytest
from datetime import datetime
from uuid import uuid4

from app.schemas.user import UserBase, UserCreate, UserResponse, UserLogin
from app.schemas.event import EventBase, EventCreate, EventResponse
from app.models.user import UserRole
from app.models.event import EventStatus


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


class TestEventSchemas:
    """Testes para schemas de Event"""

    def test_event_base(self):
        """Testa EventBase"""
        data = {
            "name": "Test Event",
            "date": datetime.now(),
            "status": EventStatus.PUBLISHED,
        }
        event = EventBase(**data)
        assert event.name == "Test Event"
        assert event.status == EventStatus.PUBLISHED

    def test_event_base_default_status(self):
        """Testa EventBase com status padrão"""
        data = {
            "name": "Test Event",
            "date": datetime.now(),
        }
        event = EventBase(**data)
        assert event.status == EventStatus.DRAFT

    def test_event_create(self):
        """Testa EventCreate"""
        data = {
            "name": "Test Event",
            "date": datetime.now(),
            "status": EventStatus.PUBLISHED,
        }
        event = EventCreate(**data)
        assert event.name == "Test Event"
        assert event.status == EventStatus.PUBLISHED

    def test_event_response(self):
        """Testa EventResponse"""
        event_id = uuid4()
        photographer_id = uuid4()
        data = {
            "id": event_id,
            "photographer_id": photographer_id,
            "name": "Test Event",
            "date": datetime.now(),
            "status": EventStatus.PUBLISHED,
            "created_at": datetime.now(),
        }
        event = EventResponse(**data)
        assert event.id == event_id
        assert event.photographer_id == photographer_id
        assert event.name == "Test Event"
        assert event.status == EventStatus.PUBLISHED

    def test_event_response_from_model(self, sample_event):
        """Testa criação de EventResponse a partir de modelo"""
        response = EventResponse.model_validate(sample_event)
        assert response.id == sample_event.id
        assert response.name == sample_event.name
        assert response.photographer_id == sample_event.photographer_id
