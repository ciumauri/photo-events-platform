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
            assert service.client is None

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
                photos_count=5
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
                photos_count=3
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
                photos_count=2
            )

            assert result is False

    def test_generate_temp_password(self):
        """Testa geração de senha temporária"""
        service = EmailService()
        password = service._generate_temp_password()

        assert len(password) == 12
        assert password.isalnum()  # Apenas letras e números
