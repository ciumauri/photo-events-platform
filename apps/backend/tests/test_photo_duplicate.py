"""Testes para detecção de fotos duplicadas."""

import pytest
from io import BytesIO
from unittest.mock import Mock, patch
from uuid import uuid4

from app.repositories.photo_repository import DuplicatePhotoError
from app.services.photo_service import PhotoService
from app.models.photo import Photo, PhotoProcessingStatus
from app.models.album import Album, AlbumStatus
from app.utils.photo_content_hash import compute_photo_content_hash
from datetime import datetime, timedelta


class TestPhotoContentHash:
    def test_same_bytes_same_hash(self):
        data = b"same-image-bytes"
        assert compute_photo_content_hash(data) == compute_photo_content_hash(data)

    def test_different_bytes_different_hash(self):
        assert compute_photo_content_hash(b"a") != compute_photo_content_hash(b"b")


class TestDuplicatePhotoUpload:
    @patch("app.services.photo_service.ThumbnailService")
    @patch("app.services.photo_service.StorageService")
    @patch("app.services.photo_service.WatermarkService")
    def test_upload_photo_rejects_duplicate(
        self, mock_watermark, mock_storage, mock_thumbnail, db_session, sample_photographer
    ):
        album = Album(
            id=uuid4(),
            photographer_id=sample_photographer.id,
            name="Dup Album",
            date=datetime.now() + timedelta(days=30),
            status=AlbumStatus.PUBLISHED,
        )
        db_session.add(album)
        db_session.commit()

        content = b"duplicate-image-content"
        content_hash = compute_photo_content_hash(content)
        existing = Photo(
            id=uuid4(),
            album_id=album.id,
            content_hash=content_hash,
            processing_status=PhotoProcessingStatus.READY.value,
            original_path="s3://b/o.jpg",
            watermark_path="s3://b/w.jpg",
        )
        db_session.add(existing)
        db_session.commit()

        service = PhotoService(db_session)
        with pytest.raises(DuplicatePhotoError, match="já foi enviada"):
            service.upload_photo(
                album_id=album.id,
                file_content=content,
                filename="test.jpg",
                photographer_id=sample_photographer.id,
            )

    @patch("app.services.photo_service.settings")
    @patch("app.workers.tasks.process_photo_upload")
    @patch("app.services.photo_service.StorageService")
    def test_enqueue_upload_rejects_duplicate(
        self, mock_storage, mock_task, mock_settings, db_session, sample_photographer
    ):
        mock_settings.celery_configured = True
        mock_task.delay.return_value = Mock(id="task-dup")

        album = Album(
            id=uuid4(),
            photographer_id=sample_photographer.id,
            name="Dup Album 2",
            date=datetime.now() + timedelta(days=30),
            status=AlbumStatus.PUBLISHED,
        )
        db_session.add(album)
        db_session.commit()

        content = b"queued-duplicate"
        content_hash = compute_photo_content_hash(content)
        db_session.add(
            Photo(
                id=uuid4(),
                album_id=album.id,
                content_hash=content_hash,
                processing_status=PhotoProcessingStatus.PENDING.value,
            )
        )
        db_session.commit()

        mock_storage_instance = Mock()
        mock_storage_instance.upload_staging.return_value = "s3://bucket/staging/raw.jpg"
        mock_storage.return_value = mock_storage_instance

        service = PhotoService(db_session)
        with pytest.raises(DuplicatePhotoError):
            service.enqueue_upload_photo(
                album_id=album.id,
                file_content=content,
                filename="test.jpg",
                photographer_id=sample_photographer.id,
            )

        mock_storage_instance.upload_staging.assert_not_called()
