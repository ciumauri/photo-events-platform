"""Testes para dependências do FastAPI"""

import pytest
from fastapi import HTTPException, status
from unittest.mock import Mock, patch

from app.api.dependencies import get_current_user, OptionalUser, require_role
from app.models.user import User, UserRole
from app.core.auth import create_access_token, decode_token


class TestDependencies:
    """Testes para dependências de autenticação"""

    @pytest.mark.asyncio
    async def test_get_current_user_success(self, db_session, sample_user):
        """Testa obtenção de usuário autenticado com token válido"""
        token_data = {
            "sub": str(sample_user.id),
            "email": sample_user.email,
            "role": sample_user.role.value,
        }
        token = create_access_token(token_data)

        # Mock do HTTPAuthorizationCredentials
        credentials = Mock()
        credentials.credentials = token

        user = await get_current_user(credentials, db_session)

        assert user is not None
        assert user.id == sample_user.id
        assert user.email == sample_user.email

    @pytest.mark.asyncio
    async def test_get_current_user_invalid_token(self, db_session):
        """Testa obtenção com token inválido"""
        credentials = Mock()
        credentials.credentials = "invalid_token"

        with pytest.raises(HTTPException) as exc_info:
            await get_current_user(credentials, db_session)

        assert exc_info.value.status_code == status.HTTP_401_UNAUTHORIZED
        assert "inválido" in exc_info.value.detail.lower()

    @pytest.mark.asyncio
    async def test_get_current_user_no_sub(self, db_session):
        """Testa obtenção com token sem 'sub'"""
        # Criar token sem 'sub'
        token_data = {
            "email": "test@example.com",
        }
        token = create_access_token(token_data)

        credentials = Mock()
        credentials.credentials = token

        with pytest.raises(HTTPException) as exc_info:
            await get_current_user(credentials, db_session)

        assert exc_info.value.status_code == status.HTTP_401_UNAUTHORIZED

    @pytest.mark.asyncio
    async def test_get_current_user_invalid_uuid(self, db_session):
        """Testa obtenção com UUID inválido no token"""
        token_data = {
            "sub": "not-a-uuid",
            "email": "test@example.com",
        }
        token = create_access_token(token_data)

        credentials = Mock()
        credentials.credentials = token

        with pytest.raises(HTTPException) as exc_info:
            await get_current_user(credentials, db_session)

        assert exc_info.value.status_code == status.HTTP_401_UNAUTHORIZED

    @pytest.mark.asyncio
    async def test_get_current_user_not_found(self, db_session):
        """Testa obtenção quando usuário não existe"""
        from uuid import uuid4
        fake_user_id = uuid4()
        token_data = {
            "sub": str(fake_user_id),
            "email": "nonexistent@example.com",
        }
        token = create_access_token(token_data)

        credentials = Mock()
        credentials.credentials = token

        with pytest.raises(HTTPException) as exc_info:
            await get_current_user(credentials, db_session)

        assert exc_info.value.status_code == status.HTTP_401_UNAUTHORIZED
        assert "não encontrado" in exc_info.value.detail.lower()

    @pytest.mark.asyncio
    async def test_optional_user_authenticated(self, db_session, sample_user):
        """Testa OptionalUser com usuário autenticado"""
        token_data = {
            "sub": str(sample_user.id),
            "email": sample_user.email,
            "role": sample_user.role.value,
        }
        token = create_access_token(token_data)

        credentials = Mock()
        credentials.credentials = token

        user = await OptionalUser(credentials, db_session)

        assert user is not None
        assert user.id == sample_user.id

    @pytest.mark.asyncio
    async def test_optional_user_not_authenticated(self, db_session):
        """Testa OptionalUser sem autenticação"""
        user = await OptionalUser(None, db_session)

        assert user is None

    @pytest.mark.asyncio
    async def test_optional_user_invalid_token(self, db_session):
        """Testa OptionalUser com token inválido"""
        credentials = Mock()
        credentials.credentials = "invalid_token"

        user = await OptionalUser(credentials, db_session)

        assert user is None

    @pytest.mark.asyncio
    async def test_require_role_allowed(self, db_session, sample_photographer):
        """Testa require_role com role permitido"""
        token_data = {
            "sub": str(sample_photographer.id),
            "email": sample_photographer.email,
            "role": sample_photographer.role.value,
        }
        token = create_access_token(token_data)

        credentials = Mock()
        credentials.credentials = token

        # Criar dependency com role permitido
        role_checker = require_role(["PHOTOGRAPHER", "ADMIN"])
        user = await role_checker(
            await get_current_user(credentials, db_session)
        )

        assert user is not None
        assert user.role == UserRole.PHOTOGRAPHER

    @pytest.mark.asyncio
    async def test_require_role_forbidden(self, db_session, sample_user):
        """Testa require_role com role não permitido"""
        token_data = {
            "sub": str(sample_user.id),
            "email": sample_user.email,
            "role": sample_user.role.value,  # CLIENT
        }
        token = create_access_token(token_data)

        credentials = Mock()
        credentials.credentials = token

        # Criar dependency com role não permitido
        role_checker = require_role(["PHOTOGRAPHER", "ADMIN"])

        with pytest.raises(HTTPException) as exc_info:
            current_user = await get_current_user(credentials, db_session)
            await role_checker(current_user)

        assert exc_info.value.status_code == status.HTTP_403_FORBIDDEN
        assert "insuficiente" in exc_info.value.detail.lower()
