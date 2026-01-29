"""Testes para AuthService"""

import pytest
from fastapi import HTTPException, status
from uuid import uuid4

from app.services.auth_service import AuthService
from app.schemas.user import UserCreate, UserLogin
from app.models.user import User, UserRole
from app.core.auth import get_password_hash


class TestAuthService:
    """Testes para AuthService"""

    def test_register_user_success(self, db_session):
        """Testa registro de novo usuário com sucesso"""
        service = AuthService(db_session)
        user_data = UserCreate(
            email="newuser@example.com",
            password="password123",
            role=UserRole.CLIENT,
        )

        user = service.register_user(user_data)

        assert user.id is not None
        assert user.email == "newuser@example.com"
        assert user.role == UserRole.CLIENT
        assert user.slug == "newuser"  # nick da URL: parte do email antes do @
        # Verificar que senha foi hasheada
        assert user.password_hash != "password123"
        assert len(user.password_hash) > 0

    def test_register_user_duplicate_email(self, db_session, sample_user):
        """Testa registro com email já existente"""
        service = AuthService(db_session)
        user_data = UserCreate(
            email=sample_user.email,
            password="password123",
            role=UserRole.CLIENT,
        )

        with pytest.raises(HTTPException) as exc_info:
            service.register_user(user_data)

        assert exc_info.value.status_code == status.HTTP_400_BAD_REQUEST
        assert "já cadastrado" in exc_info.value.detail.lower()

    def test_authenticate_user_success(self, db_session):
        """Testa autenticação com credenciais válidas"""
        service = AuthService(db_session)
        
        # Criar usuário
        user = User(
            id=uuid4(),
            email="auth@example.com",
            password_hash=get_password_hash("password123"),
            role=UserRole.CLIENT,
        )
        db_session.add(user)
        db_session.commit()

        login_data = UserLogin(
            email="auth@example.com",
            password="password123",
        )

        result = service.authenticate_user(login_data)

        assert "access_token" in result
        assert "refresh_token" in result
        assert result["token_type"] == "bearer"
        assert "user" in result
        assert result["user"]["email"] == "auth@example.com"
        assert result["user"]["id"] == str(user.id)

    def test_authenticate_user_invalid_email(self, db_session):
        """Testa autenticação com email inexistente"""
        service = AuthService(db_session)
        login_data = UserLogin(
            email="nonexistent@example.com",
            password="password123",
        )

        with pytest.raises(HTTPException) as exc_info:
            service.authenticate_user(login_data)

        assert exc_info.value.status_code == status.HTTP_401_UNAUTHORIZED
        assert "incorretos" in exc_info.value.detail.lower()

    def test_authenticate_user_invalid_password(self, db_session):
        """Testa autenticação com senha incorreta"""
        service = AuthService(db_session)
        
        # Criar usuário
        user = User(
            id=uuid4(),
            email="auth2@example.com",
            password_hash=get_password_hash("correct_password"),
            role=UserRole.CLIENT,
        )
        db_session.add(user)
        db_session.commit()

        login_data = UserLogin(
            email="auth2@example.com",
            password="wrong_password",
        )

        with pytest.raises(HTTPException) as exc_info:
            service.authenticate_user(login_data)

        assert exc_info.value.status_code == status.HTTP_401_UNAUTHORIZED
        assert "incorretos" in exc_info.value.detail.lower()

    def test_get_user_by_id_success(self, db_session, sample_user):
        """Testa obtenção de usuário por ID"""
        service = AuthService(db_session)
        user = service.get_user_by_id(sample_user.id)

        assert user is not None
        assert user.id == sample_user.id
        assert user.email == sample_user.email

    def test_get_user_by_id_not_found(self, db_session):
        """Testa obtenção de usuário inexistente"""
        service = AuthService(db_session)
        user = service.get_user_by_id(uuid4())

        assert user is None
