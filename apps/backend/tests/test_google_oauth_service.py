"""Testes para GoogleOAuthService."""

import pytest
from unittest.mock import patch, Mock

from fastapi import HTTPException

from app.services.google_oauth_service import (
    GoogleOAuthService,
    get_oauth_service,
)


class TestGoogleOAuthServiceInit:
    """Testes do construtor."""

    @patch("app.services.google_oauth_service.settings")
    def test_init_with_settings(self, mock_settings):
        """Usa client_id e client_secret das settings quando configurados."""
        mock_settings.google_oauth_client_id = "client_id"
        mock_settings.google_oauth_client_secret = "secret"
        mock_settings.google_oauth_redirect_uri = "http://localhost/callback"

        service = GoogleOAuthService()
        assert service.client_id == "client_id"
        assert service.client_secret == "secret"
        assert service.redirect_uri == "http://localhost/callback"

    @patch("app.services.google_oauth_service.settings")
    def test_init_without_settings_uses_defaults(self, mock_settings):
        """Sem settings usa valores padrão."""
        mock_settings.google_oauth_client_id = None
        mock_settings.google_oauth_client_secret = None
        mock_settings.google_oauth_redirect_uri = "http://localhost/cb"

        service = GoogleOAuthService()
        assert "YOUR_GOOGLE" in service.client_id
        assert "YOUR_GOOGLE" in service.client_secret


class TestGoogleOAuthServiceGetAuthorizationUrl:
    """Testes de get_authorization_url."""

    @patch("app.services.google_oauth_service.settings")
    def test_get_authorization_url_contains_params(self, mock_settings):
        mock_settings.google_oauth_client_id = "cid"
        mock_settings.google_oauth_client_secret = "sec"
        mock_settings.google_oauth_redirect_uri = "https://app.com/cb"

        service = GoogleOAuthService()
        url = service.get_authorization_url(state="my_state")

        assert "accounts.google.com" in url
        assert "client_id=cid" in url
        assert "state=my_state" in url
        assert "response_type=code" in url
        assert "scope=" in url
        assert "redirect_uri=" in url


class TestGoogleOAuthServiceExchangeCode:
    """Testes de exchange_code_for_tokens."""

    @patch("app.services.google_oauth_service.settings")
    @patch("app.services.google_oauth_service.httpx.Client")
    def test_exchange_code_success(self, mock_client_class, mock_settings):
        mock_settings.google_oauth_client_id = "c"
        mock_settings.google_oauth_client_secret = "s"
        mock_settings.google_oauth_redirect_uri = "http://localhost/cb"

        mock_response = Mock()
        mock_response.raise_for_status = Mock()
        mock_response.json.return_value = {
            "access_token": "at",
            "refresh_token": "rt",
            "expires_in": 3600,
        }
        mock_client = Mock()
        mock_client.post.return_value = mock_response
        mock_client_class.return_value.__enter__.return_value = mock_client
        mock_client_class.return_value.__exit__.return_value = None

        service = GoogleOAuthService()
        result = service.exchange_code_for_tokens("auth_code")

        assert result["access_token"] == "at"
        assert result["refresh_token"] == "rt"
        assert result["expires_in"] == 3600
        mock_client.post.assert_called_once()

    @patch("app.services.google_oauth_service.settings")
    @patch("app.services.google_oauth_service.httpx.Client")
    def test_exchange_code_httperror_raises_400(self, mock_client_class, mock_settings):
        import httpx

        mock_settings.google_oauth_client_id = "c"
        mock_settings.google_oauth_client_secret = "s"
        mock_settings.google_oauth_redirect_uri = "http://localhost/cb"

        mock_client = Mock()
        mock_client.post.side_effect = httpx.HTTPError("error")
        mock_client_class.return_value.__enter__.return_value = mock_client
        mock_client_class.return_value.__exit__.return_value = None

        service = GoogleOAuthService()
        with pytest.raises(HTTPException) as exc_info:
            service.exchange_code_for_tokens("bad_code")
        assert exc_info.value.status_code == 400
        assert "Google" in exc_info.value.detail


class TestGoogleOAuthServiceGetUserInfo:
    """Testes de get_user_info."""

    @patch("app.services.google_oauth_service.settings")
    @patch("app.services.google_oauth_service.httpx.Client")
    def test_get_user_info_success(self, mock_client_class, mock_settings):
        mock_settings.google_oauth_client_id = "c"
        mock_settings.google_oauth_client_secret = "s"
        mock_settings.google_oauth_redirect_uri = "http://localhost/cb"

        mock_response = Mock()
        mock_response.raise_for_status = Mock()
        mock_response.json.return_value = {
            "id": "google_123",
            "email": "user@gmail.com",
            "name": "User Name",
        }
        mock_client = Mock()
        mock_client.get.return_value = mock_response
        mock_client_class.return_value.__enter__.return_value = mock_client
        mock_client_class.return_value.__exit__.return_value = None

        service = GoogleOAuthService()
        result = service.get_user_info("access_token")

        assert result["email"] == "user@gmail.com"
        assert result["id"] == "google_123"
        mock_client.get.assert_called_once()
        call_headers = mock_client.get.call_args[1]["headers"]
        assert "Bearer access_token" in call_headers["Authorization"]

    @patch("app.services.google_oauth_service.settings")
    @patch("app.services.google_oauth_service.httpx.Client")
    def test_get_user_info_httperror_raises_401(self, mock_client_class, mock_settings):
        import httpx

        mock_settings.google_oauth_client_id = "c"
        mock_settings.google_oauth_client_secret = "s"
        mock_settings.google_oauth_redirect_uri = "http://localhost/cb"

        mock_client = Mock()
        mock_client.get.side_effect = httpx.HTTPError("unauthorized")
        mock_client_class.return_value.__enter__.return_value = mock_client
        mock_client_class.return_value.__exit__.return_value = None

        service = GoogleOAuthService()
        with pytest.raises(HTTPException) as exc_info:
            service.get_user_info("invalid_token")
        assert exc_info.value.status_code == 401


class TestGoogleOAuthServiceValidateToken:
    """Testes de validate_access_token."""

    @patch("app.services.google_oauth_service.settings")
    @patch.object(GoogleOAuthService, "get_user_info")
    def test_validate_access_token_valid_returns_true(self, mock_get_user_info, mock_settings):
        mock_settings.google_oauth_client_id = "c"
        mock_settings.google_oauth_client_secret = "s"
        mock_settings.google_oauth_redirect_uri = "http://localhost/cb"
        mock_get_user_info.return_value = {"email": "u@x.com"}

        service = GoogleOAuthService()
        assert service.validate_access_token("valid_token") is True

    @patch("app.services.google_oauth_service.settings")
    @patch.object(GoogleOAuthService, "get_user_info")
    def test_validate_access_token_invalid_returns_false(self, mock_get_user_info, mock_settings):
        mock_settings.google_oauth_client_id = "c"
        mock_settings.google_oauth_client_secret = "s"
        mock_settings.google_oauth_redirect_uri = "http://localhost/cb"
        mock_get_user_info.side_effect = HTTPException(status_code=401, detail="Invalid")

        service = GoogleOAuthService()
        assert service.validate_access_token("invalid_token") is False


class TestGetOAuthService:
    """Testes do singleton get_oauth_service."""

    def test_get_oauth_service_returns_instance(self):
        """get_oauth_service retorna instância de GoogleOAuthService."""
        try:
            service = get_oauth_service()
            assert isinstance(service, GoogleOAuthService)
        finally:
            import app.services.google_oauth_service as mod

            mod._oauth_service = None
