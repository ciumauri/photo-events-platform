"""Testes: fotos com miniatura aparecem primeiro na listagem do álbum."""

from datetime import datetime, timedelta
from uuid import uuid4

from app.models.album import Album, AlbumStatus
from app.models.photo import Photo, PhotoProcessingStatus
from app.repositories.photo_repository import PhotoRepository


class TestPhotoDisplayOrder:
    def test_paginated_list_puts_thumbnails_first(self, db_session, sample_photographer):
        album = Album(
            id=uuid4(),
            photographer_id=sample_photographer.id,
            name="Order Album",
            date=datetime.now() + timedelta(days=30),
            status=AlbumStatus.PUBLISHED,
        )
        pending_new = Photo(
            id=uuid4(),
            album_id=album.id,
            processing_status=PhotoProcessingStatus.PENDING.value,
            created_at=datetime.now(),
        )
        ready_old = Photo(
            id=uuid4(),
            album_id=album.id,
            thumbnail_path="s3://b/old.jpg",
            original_path="s3://b/o.jpg",
            processing_status=PhotoProcessingStatus.READY.value,
            created_at=datetime.now() - timedelta(hours=2),
        )
        db_session.add_all([album, pending_new, ready_old])
        db_session.commit()

        repo = PhotoRepository(db_session)
        page = repo.get_by_album_paginated(album.id, skip=0, limit=10)

        assert page[0].id == ready_old.id
        assert page[1].id == pending_new.id
