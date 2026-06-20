"""Testes para auto-correção de fotos presas vs ficheiros no R2."""

from datetime import datetime, timedelta
from unittest.mock import Mock
from uuid import uuid4

from app.models.album import Album, AlbumStatus
from app.models.photo import Photo, PhotoProcessingStatus
from app.services.photo_service import PhotoService


class TestPhotoHealFromStorage:
    def test_heal_marks_ready_when_thumbnail_path_already_in_db(
        self, db_session, sample_photographer
    ):
        album = Album(
            id=uuid4(),
            photographer_id=sample_photographer.id,
            name="Album Heal",
            date=datetime.now() + timedelta(days=30),
            status=AlbumStatus.PUBLISHED,
        )
        photo = Photo(
            id=uuid4(),
            album_id=album.id,
            thumbnail_path="s3://bucket/photos/Album_Heal/thumb/thumbnail.jpg",
            processing_status=PhotoProcessingStatus.PROCESSING.value,
        )
        db_session.add_all([album, photo])
        db_session.commit()

        service = PhotoService(db_session)
        changed = service.heal_photo_from_storage(photo, album)

        assert changed is True
        assert photo.processing_status == PhotoProcessingStatus.READY.value
        assert photo.thumbnail_path is not None

    def test_heal_discovers_thumbnail_in_r2(self, db_session, sample_photographer):
        album = Album(
            id=uuid4(),
            photographer_id=sample_photographer.id,
            name="São Gonçalo",
            date=datetime.now() + timedelta(days=30),
            status=AlbumStatus.PUBLISHED,
        )
        photo = Photo(
            id=uuid4(),
            album_id=album.id,
            processing_status=PhotoProcessingStatus.PENDING.value,
        )
        db_session.add_all([album, photo])
        db_session.commit()

        service = PhotoService(db_session)
        expected = f"s3://bucket/photos/S_o_Gon_alo/{photo.id}/thumbnail.jpg"
        service.storage.find_derivative_path = Mock(
            side_effect=lambda album_name, photo_id, file_type: (
                expected if file_type == "thumbnail" else None
            )
        )

        changed = service.heal_photo_from_storage(photo, album)

        assert changed is True
        assert photo.thumbnail_path == expected
        assert photo.processing_status == PhotoProcessingStatus.READY.value

    def test_list_paginated_heals_stuck_photos(self, db_session, sample_photographer):
        album = Album(
            id=uuid4(),
            photographer_id=sample_photographer.id,
            name="Paginated",
            date=datetime.now() + timedelta(days=30),
            status=AlbumStatus.PUBLISHED,
        )
        photo = Photo(
            id=uuid4(),
            album_id=album.id,
            thumbnail_path="s3://bucket/photos/Paginated/x/thumbnail.jpg",
            processing_status=PhotoProcessingStatus.PROCESSING.value,
        )
        db_session.add_all([album, photo])
        db_session.commit()

        service = PhotoService(db_session)
        photos, total = service.list_photos_by_album_paginated(album.id, page=1, page_size=10)

        assert total == 1
        assert photos[0].processing_status == PhotoProcessingStatus.READY.value
