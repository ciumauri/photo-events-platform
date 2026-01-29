"""Testes para PhotoService"""

import pytest
from unittest.mock import Mock, patch, MagicMock
from uuid import uuid4
from io import BytesIO

from app.services.photo_service import PhotoService
from app.models.photo import Photo
from app.models.event import Event, EventStatus
from datetime import datetime, timedelta


class TestPhotoService:
    """Testes para PhotoService"""

    @patch('app.services.photo_service.ThumbnailService')
    @patch('app.services.photo_service.StorageService')
    @patch('app.services.photo_service.WatermarkService')
    def test_upload_photo_success(self, mock_watermark, mock_storage, mock_thumbnail, db_session, sample_photographer):
        """Testa upload de foto com sucesso"""
        # Criar evento
        event = Event(
            id=uuid4(),
            photographer_id=sample_photographer.id,
            name="Test Event",
            date=datetime.now() + timedelta(days=30),
            status=EventStatus.PUBLISHED,
        )
        db_session.add(event)
        db_session.commit()

        # Mock dos serviços
        mock_storage_instance = Mock()
        mock_storage_instance.upload_photo.side_effect = [
            "s3://bucket/original.jpg",
            "s3://bucket/watermark.jpg",
            "s3://bucket/thumbnail.jpg",
        ]
        mock_storage.return_value = mock_storage_instance

        mock_watermark_instance = Mock()
        mock_watermark_instance.apply_watermark.return_value = b"watermarked_image"
        mock_watermark.return_value = mock_watermark_instance

        mock_thumbnail_instance = Mock()
        mock_thumbnail_instance.generate_thumbnail.return_value = b"thumbnail_content"
        mock_thumbnail.return_value = mock_thumbnail_instance

        service = PhotoService(db_session)
        file_content = b"fake_image_content"
        filename = "test.jpg"

        photo = service.upload_photo(
            event_id=event.id,
            file_content=file_content,
            filename=filename,
            photographer_id=sample_photographer.id,
        )

        assert photo.id is not None
        assert photo.event_id == event.id
        assert photo.original_path == "s3://bucket/original.jpg"
        assert photo.watermark_path == "s3://bucket/watermark.jpg"
        
        # Verificar que foi salvo no banco
        found = service.repository.get_by_id(photo.id)
        assert found is not None

    def test_upload_photo_event_not_found(self, db_session, sample_photographer):
        """Testa upload quando evento não existe"""
        service = PhotoService(db_session)
        fake_event_id = uuid4()

        with pytest.raises(ValueError, match="Evento não encontrado"):
            service.upload_photo(
                event_id=fake_event_id,
                file_content=b"content",
                filename="test.jpg",
                photographer_id=sample_photographer.id,
            )

    def test_upload_photo_not_owner(self, db_session, sample_photographer):
        """Testa upload quando evento não pertence ao fotógrafo"""
        # Criar outro fotógrafo
        from app.models.user import User, UserRole
        other_photographer = User(
            id=uuid4(),
            email="other@example.com",
            password_hash="hash",
            role=UserRole.PHOTOGRAPHER,
        )
        db_session.add(other_photographer)
        db_session.flush()

        # Criar evento do outro fotógrafo
        event = Event(
            id=uuid4(),
            photographer_id=other_photographer.id,
            name="Other Event",
            date=datetime.now(),
            status=EventStatus.PUBLISHED,
        )
        db_session.add(event)
        db_session.commit()

        service = PhotoService(db_session)

        with pytest.raises(ValueError, match="não pertence ao fotógrafo"):
            service.upload_photo(
                event_id=event.id,
                file_content=b"content",
                filename="test.jpg",
                photographer_id=sample_photographer.id,
            )

    def test_get_photo_success(self, db_session, sample_photo):
        """Testa obtenção de foto por ID"""
        service = PhotoService(db_session)
        photo = service.get_photo(sample_photo.id)

        assert photo is not None
        assert photo.id == sample_photo.id

    def test_get_photo_not_found(self, db_session):
        """Testa obtenção de foto inexistente"""
        service = PhotoService(db_session)
        photo = service.get_photo(uuid4())

        assert photo is None

    def test_list_photos_by_event(self, db_session, sample_event):
        """Testa listagem de fotos de um evento"""
        service = PhotoService(db_session)
        
        # Criar fotos adicionais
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

        photos = service.list_photos_by_event(sample_event.id)

        assert len(photos) >= 2
        photo_ids = [p.id for p in photos]
        assert photo1.id in photo_ids
        assert photo2.id in photo_ids

    @patch('app.services.photo_service.StorageService')
    def test_delete_photo_success(self, mock_storage, db_session, sample_photographer):
        """Testa deleção de foto com sucesso"""
        # Criar evento e foto
        event = Event(
            id=uuid4(),
            photographer_id=sample_photographer.id,
            name="Test Event",
            date=datetime.now(),
            status=EventStatus.PUBLISHED,
        )
        db_session.add(event)
        db_session.flush()

        photo = Photo(
            id=uuid4(),
            event_id=event.id,
            original_path="s3://bucket/original.jpg",
            watermark_path="s3://bucket/watermark.jpg",
        )
        db_session.add(photo)
        db_session.commit()

        # Mock do storage
        mock_storage_instance = Mock()
        mock_storage_instance.delete_photo.return_value = None
        mock_storage.return_value = mock_storage_instance

        service = PhotoService(db_session)
        result = service.delete_photo(photo.id, sample_photographer.id)

        assert result is True
        # Verificar que foi deletado do banco
        found = service.repository.get_by_id(photo.id)
        assert found is None

    def test_delete_photo_not_found(self, db_session, sample_photographer):
        """Testa deleção de foto inexistente"""
        service = PhotoService(db_session)
        result = service.delete_photo(uuid4(), sample_photographer.id)

        assert result is False

    def test_delete_photo_not_owner(self, db_session, sample_photographer):
        """Testa deleção quando foto não pertence ao fotógrafo"""
        # Criar outro fotógrafo
        from app.models.user import User, UserRole
        other_photographer = User(
            id=uuid4(),
            email="other@example.com",
            password_hash="hash",
            role=UserRole.PHOTOGRAPHER,
        )
        db_session.add(other_photographer)
        db_session.flush()

        # Criar evento do outro fotógrafo
        event = Event(
            id=uuid4(),
            photographer_id=other_photographer.id,
            name="Other Event",
            date=datetime.now(),
            status=EventStatus.PUBLISHED,
        )
        db_session.add(event)
        db_session.flush()

        photo = Photo(
            id=uuid4(),
            event_id=event.id,
            original_path="s3://bucket/original.jpg",
            watermark_path="s3://bucket/watermark.jpg",
        )
        db_session.add(photo)
        db_session.commit()

        service = PhotoService(db_session)

        with pytest.raises(ValueError, match="não pertence ao fotógrafo"):
            service.delete_photo(photo.id, sample_photographer.id)
