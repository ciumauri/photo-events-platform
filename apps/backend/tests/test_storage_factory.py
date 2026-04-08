"""Testes da fábrica de storage (R2 vs S3-compatible vs AWS)."""

from unittest.mock import Mock, patch

import pytest

from app.services import storage_factory


class TestStorageFactory:
    @patch("app.services.storage_factory.boto3.client")
    @patch("app.services.storage_factory.settings")
    def test_auto_selects_r2_when_all_r2_vars_set(self, mock_settings, mock_boto_client):
        mock_settings.storage_provider = "auto"
        mock_settings.r2_account_id = "abc123"
        mock_settings.r2_access_key_id = "key"
        mock_settings.r2_secret_access_key = "secret"
        mock_settings.r2_bucket_name = "my-bucket"
        mock_settings.s3_endpoint_url = "https://minio.local:9000"
        mock_settings.s3_region = "us-east-1"
        mock_settings.storage_public_base_url = ""

        mock_boto_client.return_value = Mock()

        client, bucket, pub = storage_factory.build_s3_client_and_public_config()

        mock_boto_client.assert_called_once()
        call_kw = mock_boto_client.call_args[1]
        assert call_kw["endpoint_url"] == "https://abc123.r2.cloudflarestorage.com"
        assert call_kw["region_name"] == "auto"
        assert bucket == "my-bucket"
        assert client is mock_boto_client.return_value
        assert pub.bucket_name == "my-bucket"

    @patch("app.services.storage_factory.boto3.client")
    @patch("app.services.storage_factory.settings")
    def test_auto_skips_r2_without_account_id_even_if_keys_and_bucket(self, mock_settings, mock_boto_client):
        """Sem R2_ACCOUNT_ID o tubequant não considera R2 configurado."""
        mock_settings.storage_provider = "auto"
        mock_settings.r2_account_id = ""
        mock_settings.r2_access_key_id = "key"
        mock_settings.r2_secret_access_key = "secret"
        mock_settings.r2_bucket_name = "b"
        mock_settings.s3_endpoint_url = ""
        mock_settings.s3_bucket_name = "aws-bucket"
        mock_settings.s3_region = "us-east-1"
        mock_settings.s3_access_key_id = "k"
        mock_settings.s3_secret_access_key = "s"
        mock_settings.storage_public_base_url = ""

        mock_boto_client.return_value = Mock()

        _, bucket, _ = storage_factory.build_s3_client_and_public_config()

        assert bucket == "aws-bucket"
        call_kw = mock_boto_client.call_args[1]
        assert "endpoint_url" not in call_kw

    @patch("app.services.storage_factory.boto3.Session")
    @patch("app.services.storage_factory.settings")
    def test_auto_selects_s3_compatible_when_no_r2(self, mock_settings, mock_session):
        mock_settings.storage_provider = "auto"
        mock_settings.r2_account_id = ""
        mock_settings.r2_access_key_id = ""
        mock_settings.r2_secret_access_key = ""
        mock_settings.r2_bucket_name = ""
        mock_settings.s3_endpoint_url = "https://minio.local:9000"
        mock_settings.s3_bucket_name = "minio-bucket"
        mock_settings.s3_region = "us-east-1"
        mock_settings.s3_access_key_id = "k"
        mock_settings.s3_secret_access_key = "s"
        mock_settings.storage_public_base_url = ""

        mock_client = Mock()
        mock_session.return_value.resource.return_value.meta.client = mock_client

        client, bucket, pub = storage_factory.build_s3_client_and_public_config()

        assert client is mock_client
        assert bucket == "minio-bucket"
        assert pub.endpoint_url == "https://minio.local:9000"

    @patch("app.services.storage_factory.boto3.client")
    @patch("app.services.storage_factory.settings")
    def test_auto_aws_when_no_endpoint_and_no_r2(self, mock_settings, mock_boto_client):
        mock_settings.storage_provider = "auto"
        mock_settings.r2_account_id = ""
        mock_settings.r2_access_key_id = ""
        mock_settings.r2_secret_access_key = ""
        mock_settings.r2_bucket_name = ""
        mock_settings.s3_endpoint_url = ""
        mock_settings.s3_bucket_name = "aws-bucket"
        mock_settings.s3_region = "sa-east-1"
        mock_settings.s3_access_key_id = "k"
        mock_settings.s3_secret_access_key = "s"
        mock_settings.storage_public_base_url = ""

        mock_boto_client.return_value = Mock()

        client, bucket, pub = storage_factory.build_s3_client_and_public_config()

        mock_boto_client.assert_called_once()
        assert "endpoint_url" not in mock_boto_client.call_args[1]
        assert bucket == "aws-bucket"
        assert pub.endpoint_url is None

    @patch("app.services.storage_factory.settings")
    def test_provider_r2_raises_if_incomplete(self, mock_settings):
        mock_settings.storage_provider = "r2"
        mock_settings.r2_account_id = ""
        mock_settings.r2_access_key_id = ""
        mock_settings.r2_secret_access_key = ""
        mock_settings.r2_bucket_name = ""

        with pytest.raises(ValueError, match="R2"):
            storage_factory.build_s3_client_and_public_config()
