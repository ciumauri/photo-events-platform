"""Testes para API Google OAuth."""

import pytest
from unittest.mock import patch, Mock
from uuid import uuid4

from fastapi import status

from app.models.user import User, UserRole
from app.core.auth import create_access_token


class TestGoogleOAuthAuthorizationUrl:
    """Testes para GET /api/auth/google/authorization-url."""

    @patch("app.api.google_oauth.get_oauth_service")
    def test_get_authorization_url_returns_url_and_state(self, mock_get_service, client):
        """Retorna authorization_url e state."""
        mock_service = Mock()
        mock_service.get_authorization_url.return_value = "https://accounts.google.com/o/oauth2/v2/auth?state=abc"
        mock_get_service.return_value = mock_service

        response = client.get("/api/auth/google/authorization-url")

        assert response.status_code == status.HTTP_200_OK
        data = response.json()
        assert "authorization_url" in data
        assert "state" in data
        assert "accounts.google.com" in data["authorization_url"]
        assert len(data["state"]) > 0
        mock_service.get_authorization_url.assert_called_once()
        call_state = mock_service.get_authorization_url.call_args[0][0]
        assert call_state == data["state"]


class TestGoogleOAuthCallback:
    """Testes para POST /api/auth/google/callback."""

    @patch("app.api.google_oauth.get_oauth_service")
    def test_callback_no_access_token_400(self, mock_get_service, client):
        """Se exchange_code não retornar access_token, retorna 400."""
        mock_service = Mock()
        mock_service.exchange_code_for_tokens.return_value = {"refresh_token": "rt"}
        mock_get_service.return_value = mock_service

        response = client.post(
            "/api/auth/google/callback",
            params={"code": "auth_code", "state": "csrf_state"},
        )

        assert response.status_code == status.HTTP_400_BAD_REQUEST
        assert "access token" in response.json()["detail"].lower()

    @patch("app.api.google_oauth.get_oauth_service")
    def test_callback_no_email_400(self, mock_get_service, client):
        """Se get_user_info não retornar email, retorna 400."""
        mock_service = Mock()
        mock_service.exchange_code_for_tokens.return_value = {
            "access_token": "at",
            "refresh_token": "rt",
            "expires_in": 3600,
        }
        mock_service.get_user_info.return_value = {"id": "google_id"}
        mock_get_service.return_value = mock_service

        response = client.post(
            "/api/auth/google/callback",
            params={"code": "auth_code", "state": "csrf_state"},
        )

        assert response.status_code == status.HTTP_400_BAD_REQUEST
        assert "email" in response.json()["detail"].lower()

    @patch("app.api.google_oauth.get_oauth_service")
    def test_callback_new_user_creates_and_returns_tokens(self, mock_get_service, client, db_session):
        """Callback com email novo cria usuário e retorna access_token e user."""
        mock_service = Mock()
        mock_service.exchange_code_for_tokens.return_value = {
            "access_token": "google_at",
            "refresh_token": "google_rt",
            "expires_in": 3600,
        }
        mock_service.get_user_info.return_value = {
            "email": "newgoogle@example.com",
            "id": "google_123",
            "name": "New User",
        }
        mock_get_service.return_value = mock_service

        response = client.post(
            "/api/auth/google/callback",
            params={"code": "auth_code", "state": "csrf_state"},
        )

        assert response.status_code == status.HTTP_200_OK
        data = response.json()
        assert data["success"] is True
        assert "access_token" in data
        assert data["user"]["email"] == "newgoogle@example.com"
        assert "id" in data["user"]
        assert data["user"]["role"] == UserRole.PHOTOGRAPHER.value

    @patch("app.api.google_oauth.get_oauth_service")
    def test_callback_new_user_respects_role_param(self, mock_get_service, client, db_session):
        """Callback com role=CLIENT cria usuário como cliente."""
        mock_service = Mock()
        mock_service.exchange_code_for_tokens.return_value = {
            "access_token": "google_at",
            "refresh_token": "google_rt",
            "expires_in": 3600,
        }
        mock_service.get_user_info.return_value = {
            "email": "clientgoogle@example.com",
            "id": "google_client",
        }
        mock_get_service.return_value = mock_service

        response = client.post(
            "/api/auth/google/callback",
            params={"code": "auth_code", "state": "csrf_state", "role": "CLIENT"},
        )

        assert response.status_code == status.HTTP_200_OK
        assert response.json()["user"]["role"] == UserRole.CLIENT.value

    @patch("app.api.google_oauth.get_oauth_service")
    def test_callback_existing_user_updates_tokens(self, mock_get_service, client, db_session, sample_user):
        """Callback com email existente atualiza tokens e retorna JWT."""
        mock_service = Mock()
        mock_service.exchange_code_for_tokens.return_value = {
            "access_token": "google_at",
            "refresh_token": "google_rt",
            "expires_in": 3600,
        }
        mock_service.get_user_info.return_value = {
            "email": sample_user.email,
            "id": "google_456",
        }
        mock_get_service.return_value = mock_service

        response = client.post(
            "/api/auth/google/callback",
            params={"code": "auth_code", "state": "csrf_state"},
        )

        assert response.status_code == status.HTTP_200_OK
        data = response.json()
        assert data["success"] is True
        assert data["user"]["id"] == str(sample_user.id)
        assert data["user"]["email"] == sample_user.email


class TestGoogleOAuthDisconnect:
    """Testes para GET /api/auth/google/disconnect."""

    def test_disconnect_unauthorized(self, client):
        """Sem token retorna 401."""
        response = client.get("/api/auth/google/disconnect")
        assert response.status_code == status.HTTP_401_UNAUTHORIZED

    def test_disconnect_success(self, client, sample_user):
        """Usuário autenticado recebe success."""
        token = create_access_token({"sub": str(sample_user.id), "email": sample_user.email})
        response = client.get(
            "/api/auth/google/disconnect",
            headers={"Authorization": f"Bearer {token}"},
        )
        assert response.status_code == status.HTTP_200_OK
        assert response.json()["success"] is True
        assert "Desconectado" in response.json()["message"]


class TestGoogleOAuthRefreshToken:
    """Testes para POST /api/auth/google/refresh-token."""

    def test_refresh_unauthorized(self, client):
        """Sem token retorna 401."""
        response = client.post("/api/auth/google/refresh-token")
        assert response.status_code == status.HTTP_401_UNAUTHORIZED

    def test_refresh_success(self, client, sample_user):
        """Usuário autenticado recebe success."""
        token = create_access_token({"sub": str(sample_user.id), "email": sample_user.email})
        response = client.post(
            "/api/auth/google/refresh-token",
            headers={"Authorization": f"Bearer {token}"},
        )
        assert response.status_code == status.HTTP_200_OK
        assert response.json()["success"] is True


class TestGoogleOAuthStatus:
    """Testes para GET /api/auth/google/status."""

    def test_status_unauthorized(self, client):
        """Sem token retorna 401."""
        response = client.get("/api/auth/google/status")
        assert response.status_code == status.HTTP_401_UNAUTHORIZED

    def test_status_success(self, client, sample_user):
        """Usuário autenticado recebe authenticated e email."""
        token = create_access_token({"sub": str(sample_user.id), "email": sample_user.email})
        response = client.get(
            "/api/auth/google/status",
            headers={"Authorization": f"Bearer {token}"},
        )
        assert response.status_code == status.HTTP_200_OK
        data = response.json()
        assert "authenticated" in data
        assert data["email"] == sample_user.email
