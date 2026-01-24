"""Testes para rotas de fotos da API"""

import pytest
from unittest.mock import patch, Mock
from fastapi import status
from uuid import uuid4
from io import BytesIO

from app.models.user import User, UserRole
from app.models.event import Event, EventStatus
from app.models.photo import Photo
from app.core.auth import create_access_token
from datetime import datetime, timedelta


class TestPhotosAPI:
    """Testes para endpoints de fotos"""

    @patch('app.api.photos.StorageService')
    @patch('app.services.photo_service.StorageService')
    @patch('app.services.photo_service.WatermarkService')
    def test_upload_photo_success(self, mock_watermark, mock_storage_service, mock_storage_api, client, db_session, sample_photographer):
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
        ]
        mock_storage_instance.get_presigned_url.return_value = "https://presigned-url.com/watermark.jpg"
        mock_storage_service.return_value = mock_storage_instance
        mock_storage_api.return_value = mock_storage_instance

        mock_watermark_instance = Mock()
        mock_watermark_instance.apply_watermark.return_value = b"watermarked"
        mock_watermark.return_value = mock_watermark_instance

        # Criar token
        token_data = {
            "sub": str(sample_photographer.id),
            "email": sample_photographer.email,
            "role": sample_photographer.role.value,
        }
        token = create_access_token(token_data)

        # Fazer upload
        response = client.post(
            f"/api/photos/upload/{event.id}",
            headers={"Authorization": f"Bearer {token}"},
            files={"file": ("test.jpg", BytesIO(b"fake_image"), "image/jpeg")}
        )

        assert response.status_code == status.HTTP_201_CREATED
        data = response.json()
        assert "id" in data
        assert data["event_id"] == str(event.id)
        assert "watermark_url" in data

    def test_upload_photo_not_photographer(self, client, sample_user, sample_event):
        """Testa upload quando usuário não é fotógrafo"""
        token_data = {
            "sub": str(sample_user.id),
            "email": sample_user.email,
            "role": sample_user.role.value,  # CLIENT, não PHOTOGRAPHER
        }
        token = create_access_token(token_data)

        response = client.post(
            f"/api/photos/upload/{sample_event.id}",
            headers={"Authorization": f"Bearer {token}"},
            files={"file": ("test.jpg", BytesIO(b"fake_image"), "image/jpeg")}
        )

        assert response.status_code == status.HTTP_403_FORBIDDEN

    def test_upload_photo_invalid_file_type(self, client, sample_photographer, sample_event):
        """Testa upload com tipo de arquivo inválido"""
        token_data = {
            "sub": str(sample_photographer.id),
            "email": sample_photographer.email,
            "role": sample_photographer.role.value,
        }
        token = create_access_token(token_data)

        response = client.post(
            f"/api/photos/upload/{sample_event.id}",
            headers={"Authorization": f"Bearer {token}"},
            files={"file": ("test.pdf", BytesIO(b"fake_pdf"), "application/pdf")}
        )

        assert response.status_code == status.HTTP_400_BAD_REQUEST
        assert "imagem" in response.json()["detail"].lower()

    @patch('app.api.photos.StorageService')
    def test_list_photos_by_event(self, mock_storage, client, db_session, sample_event):
        """Testa listagem de fotos de um evento"""
        # Criar fotos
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

        # Mock do storage
        mock_storage_instance = Mock()
        mock_storage_instance.get_presigned_url.return_value = "https://presigned-url.com/watermark.jpg"
        mock_storage.return_value = mock_storage_instance

        response = client.get(f"/api/photos/event/{sample_event.id}")

        assert response.status_code == status.HTTP_200_OK
        data = response.json()
        assert isinstance(data, list)
        assert len(data) >= 2

    @patch('app.api.photos.StorageService')
    def test_get_photo_by_id(self, mock_storage, client, sample_photo):
        """Testa obtenção de foto por ID"""
        # Mock do storage
        mock_storage_instance = Mock()
        mock_storage_instance.get_presigned_url.return_value = "https://presigned-url.com/watermark.jpg"
        mock_storage.return_value = mock_storage_instance

        response = client.get(f"/api/photos/{sample_photo.id}")

        assert response.status_code == status.HTTP_200_OK
        data = response.json()
        assert data["id"] == str(sample_photo.id)
        assert "watermark_url" in data

    def test_get_photo_not_found(self, client):
        """Testa obtenção de foto inexistente"""
        fake_id = uuid4()
        response = client.get(f"/api/photos/{fake_id}")

        assert response.status_code == status.HTTP_404_NOT_FOUND

    @patch('app.services.photo_service.StorageService')
    def test_delete_photo_success(self, mock_storage, client, db_session, sample_photographer):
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

        token_data = {
            "sub": str(sample_photographer.id),
            "email": sample_photographer.email,
            "role": sample_photographer.role.value,
        }
        token = create_access_token(token_data)

        response = client.delete(
            f"/api/photos/{photo.id}",
            headers={"Authorization": f"Bearer {token}"}
        )

        assert response.status_code == status.HTTP_204_NO_CONTENT

    def test_delete_photo_not_owner(self, client, db_session, sample_user, sample_photographer):
        """Testa deleção quando não é dono da foto"""
        # Criar evento de outro fotógrafo
        event = Event(
            id=uuid4(),
            photographer_id=sample_photographer.id,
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

        # Tentar deletar com outro usuário (mesmo que seja fotógrafo)
        other_photographer = User(
            id=uuid4(),
            email="other@example.com",
            password_hash="hash",
            role=UserRole.PHOTOGRAPHER,
        )
        db_session.add(other_photographer)
        db_session.commit()

        token_data = {
            "sub": str(other_photographer.id),
            "email": other_photographer.email,
            "role": other_photographer.role.value,
        }
        token = create_access_token(token_data)

        response = client.delete(
            f"/api/photos/{photo.id}",
            headers={"Authorization": f"Bearer {token}"}
        )

        assert response.status_code == status.HTTP_403_FORBIDDEN
