"""Testes: marcas d'água só após fase 1 (thumb + original) de todo o álbum."""

from datetime import datetime, timedelta
from unittest.mock import Mock, patch
from uuid import uuid4

import pytest

from app.models.album import Album, AlbumStatus
from app.models.photo import Photo, PhotoProcessingStatus
from app.services.photo_service import PhotoService


class TestAlbumWatermarkSchedule:
    def test_phase1_pending_while_uploads_in_queue(self, db_session, sample_photographer):
        album = Album(
            id=uuid4(),
            photographer_id=sample_photographer.id,
            name="Batch",
            date=datetime.now() + timedelta(days=30),
            status=AlbumStatus.PUBLISHED,
        )
        ready = Photo(
            id=uuid4(),
            album_id=album.id,
            thumbnail_path="s3://b/t.jpg",
            original_path="s3://b/o.jpg",
            processing_status=PhotoProcessingStatus.READY.value,
        )
        pending = Photo(
            id=uuid4(),
            album_id=album.id,
            staging_path="s3://b/staging/raw.jpg",
            processing_status=PhotoProcessingStatus.PENDING.value,
        )
        db_session.add_all([album, ready, pending])
        db_session.commit()

        service = PhotoService(db_session)
        assert service.album_phase1_pending_count(album.id) == 1

        with patch("app.workers.tasks.apply_photo_watermark_task") as mock_wm:
            result = service.schedule_album_watermarks(album.id)
            assert result["scheduled"] == 0
            assert result["skipped_pending_phase1"] is True
            mock_wm.delay.assert_not_called()

    @patch("app.services.photo_service.settings")
    def test_schedule_watermarks_when_phase1_complete(
        self, mock_settings, db_session, sample_photographer
    ):
        mock_settings.celery_configured = True

        album = Album(
            id=uuid4(),
            photographer_id=sample_photographer.id,
            name="Done",
            date=datetime.now() + timedelta(days=30),
            status=AlbumStatus.PUBLISHED,
        )
        p1 = Photo(
            id=uuid4(),
            album_id=album.id,
            thumbnail_path="s3://b/t1.jpg",
            original_path="s3://b/o1.jpg",
            processing_status=PhotoProcessingStatus.READY.value,
        )
        p2 = Photo(
            id=uuid4(),
            album_id=album.id,
            thumbnail_path="s3://b/t2.jpg",
            original_path="s3://b/o2.jpg",
            watermark_path="s3://b/w2.jpg",
            processing_status=PhotoProcessingStatus.READY.value,
        )
        db_session.add_all([album, p1, p2])
        db_session.commit()

        service = PhotoService(db_session)
        assert service.album_phase1_pending_count(album.id) == 0

        with patch("app.workers.tasks.apply_photo_watermark_task") as mock_wm:
            result = service.schedule_album_watermarks(album.id)
            assert result["scheduled"] == 1
            mock_wm.delay.assert_called_once_with(str(p1.id))

    @patch("app.services.photo_service.settings")
    def test_maybe_schedule_dispatches_album_task(
        self, mock_settings, db_session, sample_photographer
    ):
        mock_settings.celery_configured = True

        album = Album(
            id=uuid4(),
            photographer_id=sample_photographer.id,
            name="Trigger",
            date=datetime.now() + timedelta(days=30),
            status=AlbumStatus.PUBLISHED,
        )
        photo = Photo(
            id=uuid4(),
            album_id=album.id,
            thumbnail_path="s3://b/t.jpg",
            original_path="s3://b/o.jpg",
            processing_status=PhotoProcessingStatus.READY.value,
        )
        db_session.add_all([album, photo])
        db_session.commit()

        service = PhotoService(db_session)
        with patch("app.workers.tasks.apply_album_watermarks_task") as mock_batch:
            mock_batch.delay.return_value = Mock(id="batch-1")
            assert service.maybe_schedule_album_watermarks(album.id) is True
            mock_batch.delay.assert_called_once_with(str(album.id))
