"""Testes para AuthService"""

import pytest
from unittest.mock import patch
from fastapi import HTTPException, status
from uuid import uuid4

from app.services.auth_service import AuthService
from app.schemas.user import UserCreate, UserLogin
from app.models.user import User, UserRole
from app.core.auth import get_password_hash


class TestAuthService:
    """Testes para AuthService"""

    @patch("app.services.auth_service.email_service")
    def test_register_user_success(self, mock_email, db_session):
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
        mock_email.send_registration_confirmation.assert_called_once()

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

    def test_authenticate_user_blocked(self, db_session):
        """Usuário bloqueado recebe 403."""
        service = AuthService(db_session)
        user = User(
            id=uuid4(),
            email="blocked@example.com",
            password_hash=get_password_hash("pass123"),
            role=UserRole.CLIENT,
            is_blocked=True,
            block_reason="Pagamento pendente",
        )
        db_session.add(user)
        db_session.commit()

        with pytest.raises(HTTPException) as exc_info:
            service.authenticate_user(UserLogin(email="blocked@example.com", password="pass123"))
        assert exc_info.value.status_code == status.HTTP_403_FORBIDDEN
        # Pode retornar block_reason ou mensagem genérica
        assert "bloqueada" in exc_info.value.detail.lower() or "pagamento" in exc_info.value.detail.lower()

    def test_authenticate_user_blocked_no_reason(self, db_session):
        """Usuário bloqueado sem block_reason usa mensagem genérica."""
        service = AuthService(db_session)
        user = User(
            id=uuid4(),
            email="blocked2@example.com",
            password_hash=get_password_hash("pass123"),
            role=UserRole.CLIENT,
            is_blocked=True,
            block_reason=None,
        )
        db_session.add(user)
        db_session.commit()

        with pytest.raises(HTTPException) as exc_info:
            service.authenticate_user(UserLogin(email="blocked2@example.com", password="pass123"))
        assert exc_info.value.status_code == status.HTTP_403_FORBIDDEN
        assert "Conta bloqueada" in exc_info.value.detail

    def test_update_user_slug_success(self, db_session, sample_user):
        """Atualiza slug do usuário com sucesso."""
        service = AuthService(db_session)
        updated = service.update_user_slug(sample_user.id, "  MeuNick  ")
        assert updated.slug == "meunick"

    def test_update_user_slug_not_found(self, db_session):
        """Atualizar slug de usuário inexistente retorna 404."""
        service = AuthService(db_session)
        with pytest.raises(HTTPException) as exc_info:
            service.update_user_slug(uuid4(), "nick")
        assert exc_info.value.status_code == status.HTTP_404_NOT_FOUND
        assert "não encontrado" in exc_info.value.detail.lower()

    def test_update_user_slug_already_taken(self, db_session, sample_user):
        """Slug já em uso por outro usuário retorna 400."""
        other = User(
            id=uuid4(),
            email="other@example.com",
            password_hash="hash",
            role=UserRole.CLIENT,
            slug="ocupado",
        )
        db_session.add(other)
        db_session.commit()

        service = AuthService(db_session)
        with pytest.raises(HTTPException) as exc_info:
            service.update_user_slug(sample_user.id, "ocupado")
        assert exc_info.value.status_code == status.HTTP_400_BAD_REQUEST
        assert "nick" in exc_info.value.detail.lower() or "em uso" in exc_info.value.detail.lower()

    def test_register_user_slug_collision_uses_fallback(self, db_session):
        """Quando slug (nick do email) já existe, usa nick-uuid."""
        service = AuthService(db_session)
        first = User(
            id=uuid4(),
            email="nick@example.com",
            password_hash="hash",
            role=UserRole.CLIENT,
            slug="nick",
        )
        db_session.add(first)
        db_session.commit()

        user_data = UserCreate(
            email="nick@other.com",
            password="password123",
            role=UserRole.CLIENT,
        )
        user = service.register_user(user_data)
        assert user.slug.startswith("nick-")
        assert user.slug != "nick"
        assert len(user.slug) > 6

    @patch("app.services.auth_service.email_service")
    def test_request_password_reset_sends_email(self, mock_email, db_session, sample_user):
        """Pedido de reset envia e-mail quando usuário existe."""
        from app.schemas.user import ForgotPasswordRequest

        mock_email.send_password_reset_email.return_value = True
        service = AuthService(db_session)
        result = service.request_password_reset(ForgotPasswordRequest(email=sample_user.email))
        assert "Se existir uma conta" in result["message"]
        mock_email.send_password_reset_email.assert_called_once_with(sample_user.email, sample_user.id)

    @patch("app.services.auth_service.email_service")
    def test_request_password_reset_unknown_email(self, mock_email, db_session):
        """E-mail inexistente retorna mesma mensagem genérica."""
        service = AuthService(db_session)
        from app.schemas.user import ForgotPasswordRequest

        result = service.request_password_reset(ForgotPasswordRequest(email="ghost@example.com"))
        assert "Se existir uma conta" in result["message"]
        mock_email.send_password_reset_email.assert_not_called()

    def test_reset_password_success(self, db_session):
        """Redefine senha com token válido."""
        from app.core.auth import create_password_reset_token
        from app.schemas.user import ResetPasswordRequest

        user = User(
            id=uuid4(),
            email="reset@example.com",
            password_hash=get_password_hash("oldpass123"),
            role=UserRole.CLIENT,
        )
        db_session.add(user)
        db_session.commit()

        token = create_password_reset_token(user.id)
        service = AuthService(db_session)
        result = service.reset_password(
            ResetPasswordRequest(token=token, new_password="newpass456")
        )
        assert "redefinida" in result["message"].lower()

        db_session.refresh(user)
        from app.core.auth import verify_password

        assert verify_password("newpass456", user.password_hash)
        assert not verify_password("oldpass123", user.password_hash)

    def test_reset_password_invalid_token(self, db_session):
        """Token inválido retorna 400."""
        from app.schemas.user import ResetPasswordRequest

        service = AuthService(db_session)
        with pytest.raises(HTTPException) as exc_info:
            service.reset_password(
                ResetPasswordRequest(token="invalid-token", new_password="newpass456")
            )
        assert exc_info.value.status_code == status.HTTP_400_BAD_REQUEST
