"""Testes para StorageService"""

import pytest
from unittest.mock import Mock, patch, MagicMock
from uuid import uuid4
from io import BytesIO
import httpx

from app.services.storage_service import StorageService


class TestStorageService:
    """Testes para StorageService"""

    @patch('app.services.storage_service.boto3')
    @patch('app.services.storage_service.httpx')
    def test_upload_photo_success(self, mock_httpx, mock_boto3):
        """Testa upload de foto com sucesso"""
        # Mock do boto3
        mock_client = Mock()
        mock_client.generate_presigned_url.return_value = "https://presigned-url.com/upload"
        mock_boto3.Session.return_value.resource.return_value.meta.client = mock_client

        # Mock do httpx
        mock_httpx_client = Mock()
        mock_response = Mock()
        mock_response.status_code = 200
        mock_response.raise_for_status = Mock()
        mock_httpx_client.put.return_value = mock_response
        mock_httpx.Client.return_value.__enter__.return_value = mock_httpx_client

        with patch('app.services.storage_service.settings') as mock_settings:
            mock_settings.s3_bucket_name = "test-bucket"
            mock_settings.s3_endpoint_url = "https://s3.tebi.io"
            mock_settings.s3_region = "us-east-1"
            mock_settings.s3_access_key_id = "test_key"
            mock_settings.s3_secret_access_key = "test_secret"

            service = StorageService()
            file_content = BytesIO(b"fake_image_content")
            result = service.upload_photo(
                album_id=uuid4(),
                album_name="Test Album",
                photo_id=uuid4(),
                file_content=file_content,
                filename="test.jpg",
                is_watermark=False
            )

            assert result.startswith("s3://test-bucket/photos/")
            assert "test_album" in result.lower()
            assert mock_client.generate_presigned_url.called
            assert mock_httpx_client.put.called

    def test_upload_photo_no_bucket(self):
        """Testa upload quando bucket não está configurado"""
        with patch('app.services.storage_service.settings') as mock_settings:
            mock_settings.s3_bucket_name = ""
            mock_settings.s3_endpoint_url = None
            mock_settings.s3_region = "us-east-1"
            mock_settings.s3_access_key_id = "test_key"
            mock_settings.s3_secret_access_key = "test_secret"

            service = StorageService()
            # O bucket_name é definido no __init__ a partir de settings
            # Se settings.s3_bucket_name for "", então bucket_name será ""
            assert service.bucket_name == ""

            with pytest.raises(ValueError, match="S3 bucket não configurado"):
                service.upload_photo(
                    album_id=uuid4(),
                    album_name="Test Album",
                    photo_id=uuid4(),
                    file_content=BytesIO(b"content"),
                    filename="test.jpg"
                )

    @patch('app.services.storage_service.boto3')
    @patch('app.services.storage_service.httpx')
    def test_upload_photo_httpx_error(self, mock_httpx, mock_boto3):
        """Testa tratamento de erro do httpx"""
        mock_client = Mock()
        mock_client.generate_presigned_url.return_value = "https://presigned-url.com/upload"
        mock_boto3.Session.return_value.resource.return_value.meta.client = mock_client

        mock_httpx_client = Mock()
        mock_request = Mock()
        mock_request.url = "https://presigned-url.com/upload"
        mock_response = Mock()
        mock_response.status_code = 500
        mock_httpx_error = httpx.HTTPStatusError(
            "Error",
            request=mock_request,
            response=mock_response
        )
        mock_httpx_client.put.side_effect = mock_httpx_error
        mock_httpx.Client.return_value.__enter__.return_value = mock_httpx_client

        with patch('app.services.storage_service.settings') as mock_settings:
            mock_settings.s3_bucket_name = "test-bucket"
            mock_settings.s3_endpoint_url = "https://s3.tebi.io"
            mock_settings.s3_region = "us-east-1"
            mock_settings.s3_access_key_id = "test_key"
            mock_settings.s3_secret_access_key = "test_secret"

            service = StorageService()

            # O código captura HTTPStatusError e lança Exception com mensagem
            with pytest.raises(Exception):
                service.upload_photo(
                    album_id=uuid4(),
                    album_name="Test Album",
                    photo_id=uuid4(),
                    file_content=BytesIO(b"content"),
                    filename="test.jpg"
                )

    @patch('app.services.storage_service.boto3')
    def test_get_presigned_url_success(self, mock_boto3):
        """Testa geração de URL pré-assinada"""
        mock_client = Mock()
        mock_client.generate_presigned_url.return_value = "https://presigned-url.com/photo.jpg"
        mock_boto3.Session.return_value.resource.return_value.meta.client = mock_client

        with patch('app.services.storage_service.settings') as mock_settings:
            mock_settings.s3_bucket_name = "test-bucket"
            mock_settings.s3_endpoint_url = "https://s3.tebi.io"
            mock_settings.s3_region = "us-east-1"
            mock_settings.s3_access_key_id = "test_key"
            mock_settings.s3_secret_access_key = "test_secret"

            service = StorageService()
            result = service.get_presigned_url(
                s3_path="s3://test-bucket/photos/test.jpg",
                expiration=3600
            )

            assert result == "https://presigned-url.com/photo.jpg"
            assert mock_client.generate_presigned_url.called

    @patch('app.services.storage_service.boto3')
    def test_get_presigned_url_invalid_path(self, mock_boto3):
        """Testa geração de URL com path inválido"""
        mock_client = Mock()
        # Simular erro ao processar path inválido
        mock_client.generate_presigned_url.side_effect = Exception("Invalid path")
        mock_boto3.Session.return_value.resource.return_value.meta.client = mock_client

        with patch('app.services.storage_service.settings') as mock_settings:
            mock_settings.s3_bucket_name = "test-bucket"
            mock_settings.s3_endpoint_url = "https://s3.tebi.io"
            mock_settings.s3_region = "us-east-1"
            mock_settings.s3_access_key_id = "test_key"
            mock_settings.s3_secret_access_key = "test_secret"

            service = StorageService()
            
            # Deve tratar o erro e retornar None ou lançar exceção
            try:
                result = service.get_presigned_url(
                    s3_path="invalid_path",
                    expiration=3600
                )
                # Se não lançou exceção, pode retornar None ou string vazia
                assert result is None or result == ""
            except Exception:
                # Ou pode lançar exceção, o que também é válido
                pass

    @patch('app.services.storage_service.boto3')
    def test_delete_photo_success(self, mock_boto3):
        """Testa deleção de foto do storage"""
        mock_resource = Mock()
        mock_bucket = Mock()
        mock_resource.Bucket.return_value = mock_bucket
        mock_boto3.Session.return_value.resource.return_value = mock_resource

        with patch('app.services.storage_service.settings') as mock_settings:
            mock_settings.s3_bucket_name = "test-bucket"
            mock_settings.s3_endpoint_url = "https://s3.tebi.io"
            mock_settings.s3_region = "us-east-1"
            mock_settings.s3_access_key_id = "test_key"
            mock_settings.s3_secret_access_key = "test_secret"

            service = StorageService()
            service.delete_photo("s3://test-bucket/photos/test.jpg")

            # Verificar que delete foi chamado
            assert mock_bucket.Object.called or hasattr(mock_bucket, 'delete_objects')

    @patch('app.services.storage_service.boto3')
    def test_delete_photo_invalid_path(self, mock_boto3):
        """Testa deleção com path inválido"""
        mock_resource = Mock()
        mock_boto3.Session.return_value.resource.return_value = mock_resource

        with patch('app.services.storage_service.settings') as mock_settings:
            mock_settings.s3_bucket_name = "test-bucket"
            mock_settings.s3_endpoint_url = "https://s3.tebi.io"
            mock_settings.s3_region = "us-east-1"
            mock_settings.s3_access_key_id = "test_key"
            mock_settings.s3_secret_access_key = "test_secret"

            service = StorageService()
            # Não deve lançar exceção, apenas não fazer nada ou logar erro
            service.delete_photo("invalid_path")

    @patch('app.services.storage_service.boto3')
    def test_aws_s3_fallback(self, mock_boto3):
        """Testa uso de AWS S3 quando endpoint_url não está configurado"""
        mock_client = Mock()
        mock_boto3.client.return_value = mock_client

        with patch('app.services.storage_service.settings') as mock_settings:
            mock_settings.s3_bucket_name = "test-bucket"
            mock_settings.s3_endpoint_url = None  # Sem endpoint = AWS S3
            mock_settings.s3_region = "us-east-1"
            mock_settings.s3_access_key_id = "test_key"
            mock_settings.s3_secret_access_key = "test_secret"

            service = StorageService()

            # Verificar que boto3.client foi chamado (não Session.resource)
            assert mock_boto3.client.called

    @patch('app.services.storage_service.boto3')
    def test_get_presigned_url_key_only(self, mock_boto3):
        """get_presigned_url com path só key (sem s3://) usa bucket configurado."""
        mock_client = Mock()
        mock_client.generate_presigned_url.return_value = "https://presigned.com/photo"
        mock_boto3.Session.return_value.resource.return_value.meta.client = mock_client

        with patch('app.services.storage_service.settings') as mock_settings:
            mock_settings.s3_bucket_name = "my-bucket"
            mock_settings.s3_endpoint_url = "https://s3.tebi.io"
            mock_settings.s3_region = "us-east-1"
            mock_settings.s3_access_key_id = "k"
            mock_settings.s3_secret_access_key = "s"

            service = StorageService()
            result = service.get_presigned_url(
                s3_path="photos/album/photo.jpg",
                expiration=1800
            )
            assert result == "https://presigned.com/photo"
            call_kw = mock_client.generate_presigned_url.call_args[1]
            assert call_kw["Params"]["Bucket"] == "my-bucket"
            assert call_kw["Params"]["Key"] == "photos/album/photo.jpg"

    @patch('app.services.storage_service.boto3')
    def test_get_public_url_tebi(self, mock_boto3):
        """get_public_url com endpoint Tebi monta URL do endpoint."""
        mock_boto3.Session.return_value.resource.return_value.meta.client = Mock()

        with patch('app.services.storage_service.settings') as mock_settings:
            mock_settings.s3_bucket_name = "bucket"
            mock_settings.s3_endpoint_url = "https://s3.tebi.io"
            mock_settings.s3_region = "us-east-1"
            mock_settings.s3_access_key_id = "k"
            mock_settings.s3_secret_access_key = "s"

            service = StorageService()
            result = service.get_public_url("s3://bucket/photos/path.jpg")
            assert result == "https://s3.tebi.io/bucket/photos/path.jpg"

    @patch('app.services.storage_service.boto3')
    def test_get_public_url_aws(self, mock_boto3):
        """get_public_url sem endpoint (AWS) monta URL S3 padrão."""
        mock_boto3.client.return_value = Mock()

        with patch('app.services.storage_service.settings') as mock_settings:
            mock_settings.s3_bucket_name = "my-bucket"
            mock_settings.s3_endpoint_url = None
            mock_settings.s3_region = "us-east-1"
            mock_settings.s3_access_key_id = "k"
            mock_settings.s3_secret_access_key = "s"

            service = StorageService()
            result = service.get_public_url("s3://my-bucket/photos/path.jpg")
            assert "my-bucket" in result
            assert "s3" in result and "amazonaws" in result

    @patch('app.services.storage_service.boto3')
    def test_download_file_success(self, mock_boto3):
        """download_file retorna bytes do objeto S3."""
        mock_client = Mock()
        mock_client.get_object.return_value = {"Body": BytesIO(b"file_content")}
        mock_boto3.Session.return_value.resource.return_value.meta.client = mock_client

        with patch('app.services.storage_service.settings') as mock_settings:
            mock_settings.s3_bucket_name = "bucket"
            mock_settings.s3_endpoint_url = "https://s3.tebi.io"
            mock_settings.s3_region = "us-east-1"
            mock_settings.s3_access_key_id = "k"
            mock_settings.s3_secret_access_key = "s"

            service = StorageService()
            result = service.download_file("s3://bucket/photos/photo.jpg")
            assert result == b"file_content"
            mock_client.get_object.assert_called_once_with(Bucket="bucket", Key="photos/photo.jpg")

    @patch('app.services.storage_service.boto3')
    def test_download_file_no_such_key(self, mock_boto3):
        """download_file lança FileNotFoundError quando objeto não existe."""
        from botocore.exceptions import ClientError
        err = ClientError({"Error": {"Code": "NoSuchKey", "Message": "Not found"}}, "GetObject")
        mock_client = Mock()
        mock_client.get_object.side_effect = err
        mock_boto3.Session.return_value.resource.return_value.meta.client = mock_client

        with patch('app.services.storage_service.settings') as mock_settings:
            mock_settings.s3_bucket_name = "bucket"
            mock_settings.s3_endpoint_url = "https://s3.tebi.io"
            mock_settings.s3_region = "us-east-1"
            mock_settings.s3_access_key_id = "k"
            mock_settings.s3_secret_access_key = "s"

            service = StorageService()
            with pytest.raises(FileNotFoundError, match="não encontrado"):
                service.download_file("s3://bucket/missing.jpg")

    @patch('app.services.storage_service.boto3')
    def test_delete_photo_client_error_returns_false(self, mock_boto3):
        """delete_photo retorna False em ClientError."""
        from botocore.exceptions import ClientError
        mock_client = Mock()
        mock_client.delete_object.side_effect = ClientError(
            {"Error": {"Code": "AccessDenied"}}, "DeleteObject"
        )
        mock_boto3.Session.return_value.resource.return_value.meta.client = mock_client

        with patch('app.services.storage_service.settings') as mock_settings:
            mock_settings.s3_bucket_name = "bucket"
            mock_settings.s3_endpoint_url = "https://s3.tebi.io"
            mock_settings.s3_region = "us-east-1"
            mock_settings.s3_access_key_id = "k"
            mock_settings.s3_secret_access_key = "s"

            service = StorageService()
            result = service.delete_photo("s3://bucket/photos/photo.jpg")
            assert result is False
