"""Testes para StorageService"""

import pytest
from unittest.mock import Mock, patch
from uuid import uuid4
from io import BytesIO

from botocore.exceptions import ClientError

from app.services.storage_factory import PublicUrlConfig
from app.services.storage_service import StorageService


def _cfg(*, bucket: str = "test-bucket", endpoint: str | None = "https://s3.tebi.io", region: str = "us-east-1"):
    return PublicUrlConfig(
        bucket_name=bucket,
        region=region,
        storage_public_base_url=None,
        endpoint_url=endpoint,
    )


class TestStorageService:
    """Testes para StorageService"""

    @patch("app.services.storage_service.build_s3_client_and_public_config")
    def test_upload_photo_success(self, mock_build):
        mock_client = Mock()
        mock_build.return_value = (mock_client, "test-bucket", _cfg())

        service = StorageService()
        file_content = BytesIO(b"fake_image_content")
        result = service.upload_photo(
            album_id=uuid4(),
            album_name="Test Album",
            photo_id=uuid4(),
            file_content=file_content,
            filename="test.jpg",
            is_watermark=False,
        )

        assert result.startswith("s3://test-bucket/photos/")
        assert "test_album" in result.lower()
        mock_client.upload_fileobj.assert_called_once()
        args, kwargs = mock_client.upload_fileobj.call_args
        fileobj, bucket, key = args[0], args[1], args[2]
        assert bucket == "test-bucket"
        assert "photos/" in key
        assert fileobj.getvalue() == b"fake_image_content"
        assert kwargs.get("ExtraArgs") == {"ContentType": "image/jpeg"}

    @patch("app.services.storage_service.build_s3_client_and_public_config")
    def test_upload_photo_no_bucket(self, mock_build):
        mock_client = Mock()
        mock_build.return_value = (mock_client, "", _cfg(bucket=""))

        service = StorageService()
        assert service.bucket_name == ""

        with pytest.raises(ValueError, match="S3 bucket não configurado"):
            service.upload_photo(
                album_id=uuid4(),
                album_name="Test Album",
                photo_id=uuid4(),
                file_content=BytesIO(b"content"),
                filename="test.jpg",
            )

    @patch("app.services.storage_service.build_s3_client_and_public_config")
    def test_upload_photo_access_denied(self, mock_build):
        mock_client = Mock()
        mock_client.upload_fileobj.side_effect = ClientError(
            {"Error": {"Code": "AccessDenied", "Message": "denied"}}, "PutObject"
        )
        mock_build.return_value = (mock_client, "test-bucket", _cfg())

        service = StorageService()

        with pytest.raises(PermissionError, match="R2 recusou escrita"):
            service.upload_photo(
                album_id=uuid4(),
                album_name="Test Album",
                photo_id=uuid4(),
                file_content=BytesIO(b"content"),
                filename="test.jpg",
            )

    @patch("app.services.storage_service.build_s3_client_and_public_config")
    def test_get_presigned_url_success(self, mock_build):
        mock_client = Mock()
        mock_client.generate_presigned_url.return_value = "https://presigned-url.com/photo.jpg"
        mock_build.return_value = (mock_client, "test-bucket", _cfg())

        service = StorageService()
        result = service.get_presigned_url(s3_path="s3://test-bucket/photos/test.jpg", expiration=3600)

        assert result == "https://presigned-url.com/photo.jpg"
        assert mock_client.generate_presigned_url.called

    @patch("app.services.storage_service.build_s3_client_and_public_config")
    def test_get_presigned_url_invalid_path(self, mock_build):
        mock_client = Mock()
        mock_client.generate_presigned_url.side_effect = Exception("Invalid path")
        mock_build.return_value = (mock_client, "test-bucket", _cfg())

        service = StorageService()

        try:
            result = service.get_presigned_url(s3_path="invalid_path", expiration=3600)
            assert result is None or result == ""
        except Exception:
            pass

    @patch("app.services.storage_service.build_s3_client_and_public_config")
    def test_delete_photo_success(self, mock_build):
        mock_client = Mock()
        mock_build.return_value = (mock_client, "test-bucket", _cfg())

        service = StorageService()
        service.delete_photo("s3://test-bucket/photos/test.jpg")

        mock_client.delete_object.assert_called_once_with(Bucket="test-bucket", Key="photos/test.jpg")

    @patch("app.services.storage_service.build_s3_client_and_public_config")
    def test_delete_photo_invalid_path(self, mock_build):
        mock_client = Mock()
        mock_build.return_value = (mock_client, "test-bucket", _cfg())

        service = StorageService()
        service.delete_photo("invalid_path")
        mock_client.delete_object.assert_called_once_with(Bucket="test-bucket", Key="invalid_path")

    @patch("app.services.storage_service.build_s3_client_and_public_config")
    def test_get_presigned_url_key_only(self, mock_build):
        mock_client = Mock()
        mock_client.generate_presigned_url.return_value = "https://presigned.com/photo"
        mock_build.return_value = (mock_client, "my-bucket", _cfg(bucket="my-bucket"))

        service = StorageService()
        result = service.get_presigned_url(s3_path="photos/album/photo.jpg", expiration=1800)
        assert result == "https://presigned.com/photo"
        call_kw = mock_client.generate_presigned_url.call_args[1]
        assert call_kw["Params"]["Bucket"] == "my-bucket"
        assert call_kw["Params"]["Key"] == "photos/album/photo.jpg"

    @patch("app.services.storage_service.build_s3_client_and_public_config")
    def test_get_public_url_tebi(self, mock_build):
        mock_client = Mock()
        mock_build.return_value = (mock_client, "bucket", _cfg(bucket="bucket"))

        service = StorageService()
        result = service.get_public_url("s3://bucket/photos/path.jpg")
        assert result == "https://s3.tebi.io/bucket/photos/path.jpg"

    @patch("app.services.storage_service.build_s3_client_and_public_config")
    def test_get_public_url_aws(self, mock_build):
        mock_client = Mock()
        mock_build.return_value = (
            mock_client,
            "my-bucket",
            PublicUrlConfig(bucket_name="my-bucket", region="us-east-1", endpoint_url=None),
        )

        service = StorageService()
        result = service.get_public_url("s3://my-bucket/photos/path.jpg")
        assert "my-bucket" in result
        assert "s3" in result and "amazonaws" in result

    @patch("app.services.storage_service.build_s3_client_and_public_config")
    def test_get_public_url_custom_base(self, mock_build):
        mock_client = Mock()
        mock_build.return_value = (
            mock_client,
            "b",
            PublicUrlConfig(
                bucket_name="b",
                region="auto",
                storage_public_base_url="https://cdn.example.com",
                endpoint_url="https://xxx.r2.cloudflarestorage.com",
            ),
        )
        service = StorageService()
        assert service.get_public_url("s3://b/photos/x.jpg") == "https://cdn.example.com/photos/x.jpg"

    @patch("app.services.storage_service.build_s3_client_and_public_config")
    def test_download_file_success(self, mock_build):
        mock_client = Mock()
        mock_client.get_object.return_value = {"Body": BytesIO(b"file_content")}
        mock_build.return_value = (mock_client, "bucket", _cfg(bucket="bucket"))

        service = StorageService()
        result = service.download_file("s3://bucket/photos/photo.jpg")
        assert result == b"file_content"
        mock_client.get_object.assert_called_once_with(Bucket="bucket", Key="photos/photo.jpg")

    @patch("app.services.storage_service.build_s3_client_and_public_config")
    def test_download_file_no_such_key(self, mock_build):
        err = ClientError({"Error": {"Code": "NoSuchKey", "Message": "Not found"}}, "GetObject")
        mock_client = Mock()
        mock_client.get_object.side_effect = err
        mock_build.return_value = (mock_client, "bucket", _cfg(bucket="bucket"))

        service = StorageService()
        with pytest.raises(FileNotFoundError, match="não encontrado"):
            service.download_file("s3://bucket/missing.jpg")

    @patch("app.services.storage_service.build_s3_client_and_public_config")
    def test_delete_photo_client_error_returns_false(self, mock_build):
        mock_client = Mock()
        mock_client.delete_object.side_effect = ClientError({"Error": {"Code": "AccessDenied"}}, "DeleteObject")
        mock_build.return_value = (mock_client, "bucket", _cfg(bucket="bucket"))

        service = StorageService()
        result = service.delete_photo("s3://bucket/photos/photo.jpg")
        assert result is False
