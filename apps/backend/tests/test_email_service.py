"""Testes para EmailService"""

import pytest
from unittest.mock import Mock, patch, MagicMock
from app.services.email_service import EmailService


class TestEmailService:
    """Testes para EmailService"""

    @patch('app.services.email_service.SendGridAPIClient')
    def test_send_welcome_email_new_user_success(self, mock_sendgrid_client):
        """Testa envio de email de boas-vindas para novo usuário"""
        # Mock do cliente SendGrid
        mock_client = Mock()
        mock_response = Mock()
        mock_response.status_code = 202
        mock_client.send.return_value = mock_response
        mock_sendgrid_client.return_value = mock_client

        # Mock das configurações
        with patch('app.services.email_service.settings') as mock_settings:
            mock_settings.sendgrid_api_key = "test_key"
            mock_settings.sendgrid_from_email = "test@example.com"
            mock_settings.sendgrid_from_name = "Test"
            mock_settings.cors_origins_list = ["http://localhost:3000"]

            service = EmailService()
            result = service.send_welcome_email(
                email="newuser@example.com",
                temp_password="temp123456",
                is_new_user=True
            )

            assert result is True
            assert mock_client.send.called

    @patch('app.services.email_service.SendGridAPIClient')
    def test_send_welcome_email_existing_user_success(self, mock_sendgrid_client):
        """Testa envio de email de boas-vindas para usuário existente"""
        mock_client = Mock()
        mock_response = Mock()
        mock_response.status_code = 202
        mock_client.send.return_value = mock_response
        mock_sendgrid_client.return_value = mock_client

        with patch('app.services.email_service.settings') as mock_settings:
            mock_settings.sendgrid_api_key = "test_key"
            mock_settings.sendgrid_from_email = "test@example.com"
            mock_settings.sendgrid_from_name = "Test"
            mock_settings.cors_origins_list = ["http://localhost:3000"]

            service = EmailService()
            result = service.send_welcome_email(
                email="existing@example.com",
                temp_password="temp123456",
                is_new_user=False
            )

            assert result is True
            assert mock_client.send.called

    @patch('app.services.email_service.SendGridAPIClient')
    def test_send_welcome_email_no_config(self, mock_sendgrid_client):
        """Testa envio quando SendGrid não está configurado"""
        mock_sendgrid_client.return_value = None

        with patch('app.services.email_service.settings') as mock_settings:
            mock_settings.sendgrid_api_key = ""

            service = EmailService()
            result = service.send_welcome_email(
                email="user@example.com",
                temp_password="temp123456",
                is_new_user=True
            )

            assert result is False
            assert service._get_client() is None
            mock_sendgrid_client.assert_not_called()

    @patch('app.services.email_service.SendGridAPIClient')
    def test_send_welcome_email_sendgrid_error(self, mock_sendgrid_client):
        """Testa tratamento de erro do SendGrid"""
        mock_client = Mock()
        mock_client.send.side_effect = Exception("SendGrid error")
        mock_sendgrid_client.return_value = mock_client

        with patch('app.services.email_service.settings') as mock_settings:
            mock_settings.sendgrid_api_key = "test_key"
            mock_settings.sendgrid_from_email = "test@example.com"
            mock_settings.sendgrid_from_name = "Test"
            mock_settings.cors_origins_list = ["http://localhost:3000"]

            service = EmailService()
            result = service.send_welcome_email(
                email="user@example.com",
                temp_password="temp123456",
                is_new_user=True
            )

            assert result is False

    @patch('app.services.email_service.SendGridAPIClient')
    def test_send_welcome_email_bad_status_code(self, mock_sendgrid_client):
        """Testa quando SendGrid retorna status code de erro"""
        mock_client = Mock()
        mock_response = Mock()
        mock_response.status_code = 400
        mock_response.body = "Bad Request"
        mock_client.send.return_value = mock_response
        mock_sendgrid_client.return_value = mock_client

        with patch('app.services.email_service.settings') as mock_settings:
            mock_settings.sendgrid_api_key = "test_key"
            mock_settings.sendgrid_from_email = "test@example.com"
            mock_settings.sendgrid_from_name = "Test"
            mock_settings.cors_origins_list = ["http://localhost:3000"]

            service = EmailService()
            result = service.send_welcome_email(
                email="user@example.com",
                temp_password="temp123456",
                is_new_user=True
            )

            assert result is False

    @patch('app.services.email_service.SendGridAPIClient')
    def test_send_purchase_confirmation_success(self, mock_sendgrid_client):
        """Testa envio de email de confirmação de compra"""
        mock_client = Mock()
        mock_response = Mock()
        mock_response.status_code = 202
        mock_client.send.return_value = mock_response
        mock_sendgrid_client.return_value = mock_client

        with patch('app.services.email_service.settings') as mock_settings:
            mock_settings.sendgrid_api_key = "test_key"
            mock_settings.sendgrid_from_email = "test@example.com"
            mock_settings.sendgrid_from_name = "Test"
            mock_settings.cors_origins_list = ["http://localhost:3000"]

            service = EmailService()
            result = service.send_purchase_confirmation(
                email="customer@example.com",
                order_id="123e4567-e89b-12d3-a456-426614174000",
                photos_count=5,
                photos_access_url="http://localhost:3000/auth/compra?token=abc123",
            )

            assert result is True
            assert mock_client.send.called

    @patch('app.services.email_service.SendGridAPIClient')
    def test_send_purchase_confirmation_no_config(self, mock_sendgrid_client):
        """Testa envio quando SendGrid não está configurado"""
        mock_sendgrid_client.return_value = None

        with patch('app.services.email_service.settings') as mock_settings:
            mock_settings.sendgrid_api_key = ""

            service = EmailService()
            result = service.send_purchase_confirmation(
                email="customer@example.com",
                order_id="123e4567-e89b-12d3-a456-426614174000",
                photos_count=3,
                photos_access_url="http://localhost:3000/auth/compra?token=abc123",
            )

            assert result is False

    @patch('app.services.email_service.SendGridAPIClient')
    def test_send_purchase_confirmation_error(self, mock_sendgrid_client):
        """Testa tratamento de erro ao enviar confirmação"""
        mock_client = Mock()
        mock_client.send.side_effect = Exception("SendGrid error")
        mock_sendgrid_client.return_value = mock_client

        with patch('app.services.email_service.settings') as mock_settings:
            mock_settings.sendgrid_api_key = "test_key"
            mock_settings.sendgrid_from_email = "test@example.com"
            mock_settings.sendgrid_from_name = "Test"
            mock_settings.cors_origins_list = ["http://localhost:3000"]

            service = EmailService()
            result = service.send_purchase_confirmation(
                email="customer@example.com",
                order_id="123e4567-e89b-12d3-a456-426614174000",
                photos_count=2,
                photos_access_url="http://localhost:3000/auth/compra?token=abc123",
            )

            assert result is False

    @patch("app.services.email_service.create_post_purchase_login_token")
    @patch("app.services.email_service.SendGridAPIClient")
    def test_send_post_purchase_access_email_success(
        self, mock_sendgrid_client, mock_create_token
    ):
        """Magic link pós-compra inclui token no URL do botão."""
        from uuid import uuid4

        mock_create_token.return_value = "magic-token-xyz"
        mock_client = Mock()
        mock_response = Mock()
        mock_response.status_code = 202
        mock_client.send.return_value = mock_response
        mock_sendgrid_client.return_value = mock_client

        with patch("app.services.email_service.settings") as mock_settings:
            mock_settings.sendgrid_api_key = "test_key"
            mock_settings.sendgrid_from_email = "test@example.com"
            mock_settings.sendgrid_from_name = "Test"
            mock_settings.cors_origins_list = ["http://localhost:3000"]

            service = EmailService()
            result = service.send_post_purchase_access_email(
                email="buyer@example.com",
                order_id="order-123",
                photos_count=3,
                user_id=uuid4(),
                is_new_account=True,
                temp_password="TempPass123",
            )

            assert result is True
            assert mock_create_token.called
            assert mock_client.send.called

    @patch("app.services.email_service.create_password_reset_token")
    @patch("app.services.email_service.SendGridAPIClient")
    def test_send_password_reset_email_success(self, mock_sendgrid_client, mock_create_token):
        """E-mail de reset inclui link com token."""
        from uuid import uuid4

        mock_create_token.return_value = "reset-token-xyz"
        mock_client = Mock()
        mock_response = Mock()
        mock_response.status_code = 202
        mock_client.send.return_value = mock_response
        mock_sendgrid_client.return_value = mock_client

        with patch("app.services.email_service.settings") as mock_settings:
            mock_settings.sendgrid_api_key = "test_key"
            mock_settings.sendgrid_from_email = "test@example.com"
            mock_settings.sendgrid_from_name = "Test"
            mock_settings.cors_origins_list = ["http://localhost:3000"]

            service = EmailService()
            result = service.send_password_reset_email("user@example.com", uuid4())

            assert result is True
            assert mock_create_token.called
            assert mock_client.send.called
