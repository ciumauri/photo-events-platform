"""Testes para PhotoRepository"""

import pytest
from uuid import uuid4

from app.repositories.photo_repository import PhotoRepository
from app.models.photo import Photo


class TestPhotoRepository:
    """Testes para PhotoRepository"""

    def test_get_by_id(self, db_session, sample_photo):
        """Testa obtenção de foto por ID"""
        repo = PhotoRepository(db_session)
        photo = repo.get_by_id(sample_photo.id)

        assert photo is not None
        assert photo.id == sample_photo.id
        assert photo.event_id == sample_photo.event_id
        assert photo.original_path == sample_photo.original_path

    def test_get_by_id_not_found(self, db_session):
        """Testa obtenção de foto inexistente"""
        repo = PhotoRepository(db_session)
        photo = repo.get_by_id(uuid4())

        assert photo is None

    def test_get_by_event(self, db_session, sample_event):
        """Testa obtenção de fotos por evento"""
        repo = PhotoRepository(db_session)

        # Criar múltiplas fotos para o evento
        photo1 = Photo(
            id=uuid4(),
            event_id=sample_event.id,
            original_path="s3://bucket/photo1.jpg",
            watermark_path="s3://bucket/watermark1.jpg",
        )
        photo2 = Photo(
            id=uuid4(),
            event_id=sample_event.id,
            original_path="s3://bucket/photo2.jpg",
            watermark_path="s3://bucket/watermark2.jpg",
        )
        db_session.add_all([photo1, photo2])
        db_session.commit()

        photos = repo.get_by_event(sample_event.id)

        assert len(photos) >= 2
        photo_ids = [p.id for p in photos]
        assert photo1.id in photo_ids
        assert photo2.id in photo_ids

    def test_get_by_event_empty(self, db_session, sample_event):
        """Testa obtenção de fotos de evento sem fotos"""
        repo = PhotoRepository(db_session)
        photos = repo.get_by_event(sample_event.id)

        assert isinstance(photos, list)
        # Pode ter fotos do sample_photo se o fixture criar uma

    def test_create(self, db_session, sample_event):
        """Testa criação de foto via repositório"""
        repo = PhotoRepository(db_session)
        new_photo = Photo(
            id=uuid4(),
            event_id=sample_event.id,
            original_path="s3://bucket/new.jpg",
            watermark_path="s3://bucket/new_watermark.jpg",
        )
        created = repo.create(new_photo)

        assert created.id is not None
        assert created.original_path == "s3://bucket/new.jpg"

        # Verificar que foi salvo no banco
        found = repo.get_by_id(created.id)
        assert found is not None
        assert found.original_path == created.original_path

    def test_delete(self, db_session, sample_photo):
        """Testa deleção de foto"""
        repo = PhotoRepository(db_session)
        photo_id = sample_photo.id

        # Deletar foto
        repo.delete(sample_photo)

        # Verificar que foi deletado
        found = repo.get_by_id(photo_id)
        assert found is None
