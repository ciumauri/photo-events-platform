"""Testes para rotas de fotos da API"""

import pytest
from unittest.mock import patch, Mock
from fastapi import status
from uuid import uuid4
from io import BytesIO

from app.models.user import User, UserRole
from app.models.event import Event, EventStatus
from app.models.photo import Photo
from app.models.order import Order, OrderItem, OrderStatus
from app.core.auth import create_access_token
from datetime import datetime, timedelta
from decimal import Decimal


class TestPhotosAPI:
    """Testes para endpoints de fotos"""

    @patch("app.api.photos.StorageService")
    @patch("app.services.photo_service.ThumbnailService")
    @patch("app.services.photo_service.StorageService")
    @patch("app.services.photo_service.WatermarkService")
    def test_upload_photo_success(
        self,
        mock_watermark,
        mock_storage_service,
        mock_thumbnail,
        mock_storage_api,
        client,
        db_session,
        sample_photographer,
    ):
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
        mock_storage_instance.get_presigned_url.return_value = (
            "https://presigned-url.com/watermark.jpg"
        )
        mock_storage_service.return_value = mock_storage_instance
        mock_storage_api.return_value = mock_storage_instance

        mock_watermark_instance = Mock()
        mock_watermark_instance.apply_watermark.return_value = b"watermarked"
        mock_watermark.return_value = mock_watermark_instance

        mock_thumbnail_instance = Mock()
        mock_thumbnail_instance.generate_thumbnail.return_value = b"thumbnail_content"
        mock_thumbnail.return_value = mock_thumbnail_instance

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
            files={"file": ("test.jpg", BytesIO(b"fake_image"), "image/jpeg")},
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
            files={"file": ("test.jpg", BytesIO(b"fake_image"), "image/jpeg")},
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
            files={"file": ("test.pdf", BytesIO(b"fake_pdf"), "application/pdf")},
        )

        assert response.status_code == status.HTTP_400_BAD_REQUEST
        assert "imagem" in response.json()["detail"].lower()

    @patch("app.api.photos.StorageService")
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
        mock_storage_instance.get_presigned_url.return_value = (
            "https://presigned-url.com/watermark.jpg"
        )
        mock_storage.return_value = mock_storage_instance

        response = client.get(f"/api/photos/event/{sample_event.id}")

        assert response.status_code == status.HTTP_200_OK
        data = response.json()
        assert isinstance(data, list)
        assert len(data) >= 2

    @patch("app.api.photos.StorageService")
    def test_get_photo_by_id(self, mock_storage, client, sample_photo):
        """Testa obtenção de foto por ID"""
        # Mock do storage
        mock_storage_instance = Mock()
        mock_storage_instance.get_presigned_url.return_value = (
            "https://presigned-url.com/watermark.jpg"
        )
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

    @patch("app.services.photo_service.StorageService")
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
            f"/api/photos/{photo.id}", headers={"Authorization": f"Bearer {token}"}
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
            f"/api/photos/{photo.id}", headers={"Authorization": f"Bearer {token}"}
        )

        assert response.status_code == status.HTTP_403_FORBIDDEN

    # ========== Testes de Download Gratuito ==========

    @patch("app.api.photos.StorageService")
    def test_download_photo_with_allow_free_download(
        self, mock_storage, client, db_session, sample_event, sample_photo
    ):
        """Testa download quando evento permite download gratuito"""
        # Atualizar evento para permitir download gratuito
        sample_event.allow_free_download = True
        db_session.commit()

        # Mock do storage
        mock_storage_instance = Mock()
        mock_storage_instance.get_presigned_url.return_value = (
            "https://presigned-url.com/original.jpg"
        )
        mock_storage.return_value = mock_storage_instance

        # Fazer download sem autenticação (deve funcionar)
        response = client.get(f"/api/photos/{sample_photo.id}/download", follow_redirects=False)

        assert response.status_code == status.HTTP_302_FOUND
        assert "Location" in response.headers
        assert "presigned-url.com" in response.headers["Location"]

    @patch("app.api.photos.StorageService")
    def test_download_photo_with_zero_price(
        self, mock_storage, client, db_session, sample_event, sample_photo
    ):
        """Testa download quando preço por foto é 0.00"""
        # Atualizar evento para ter preço zero
        from decimal import Decimal

        sample_event.price_per_photo = Decimal("0.00")
        db_session.commit()

        # Mock do storage
        mock_storage_instance = Mock()
        mock_storage_instance.get_presigned_url.return_value = (
            "https://presigned-url.com/original.jpg"
        )
        mock_storage.return_value = mock_storage_instance

        # Fazer download sem autenticação (deve funcionar)
        response = client.get(f"/api/photos/{sample_photo.id}/download", follow_redirects=False)

        assert response.status_code == status.HTTP_302_FOUND
        assert "Location" in response.headers

    @patch("app.api.photos.StorageService")
    def test_download_photo_purchased(
        self, mock_storage, client, db_session, sample_user, sample_event, sample_photo
    ):
        """Testa download quando usuário comprou a foto"""
        # Criar pedido pago com a foto
        from decimal import Decimal

        order = Order(
            id=uuid4(),
            user_id=sample_user.id,
            event_id=sample_event.id,
            total_amount=Decimal("50.00"),
            status=OrderStatus.PAID,
        )
        db_session.add(order)
        db_session.flush()

        order_item = OrderItem(
            id=uuid4(),
            order_id=order.id,
            photo_id=sample_photo.id,
            price=Decimal("50.00"),
        )
        db_session.add(order_item)
        db_session.commit()

        # Mock do storage
        mock_storage_instance = Mock()
        mock_storage_instance.get_presigned_url.return_value = (
            "https://presigned-url.com/original.jpg"
        )
        mock_storage.return_value = mock_storage_instance

        # Criar token
        token_data = {
            "sub": str(sample_user.id),
            "email": sample_user.email,
            "role": sample_user.role.value,
        }
        token = create_access_token(token_data)

        # Fazer download
        response = client.get(
            f"/api/photos/{sample_photo.id}/download",
            headers={"Authorization": f"Bearer {token}"},
            follow_redirects=False,
        )

        assert response.status_code == status.HTTP_302_FOUND
        assert "Location" in response.headers

    @patch("app.api.photos.StorageService")
    def test_download_photo_denied_no_permission(
        self, mock_storage, client, db_session, sample_user, sample_event, sample_photo
    ):
        """Testa download negado quando usuário não tem permissão"""
        # Evento com preço e sem download gratuito
        from decimal import Decimal

        sample_event.price_per_photo = Decimal("50.00")
        sample_event.allow_free_download = False
        db_session.commit()

        # Mock do storage (não deve ser chamado)
        mock_storage_instance = Mock()
        mock_storage.return_value = mock_storage_instance

        # Criar token
        token_data = {
            "sub": str(sample_user.id),
            "email": sample_user.email,
            "role": sample_user.role.value,
        }
        token = create_access_token(token_data)

        # Tentar fazer download
        response = client.get(
            f"/api/photos/{sample_photo.id}/download",
            headers={"Authorization": f"Bearer {token}"},
            follow_redirects=False,
        )

        assert response.status_code == status.HTTP_403_FORBIDDEN
        assert (
            "permissão" in response.json()["detail"].lower()
            or "permission" in response.json()["detail"].lower()
        )
        # Verificar que get_presigned_url não foi chamado
        mock_storage_instance.get_presigned_url.assert_not_called()

    @patch("app.api.photos.StorageService")
    def test_download_photo_not_found(self, mock_storage, client):
        """Testa download de foto inexistente"""
        fake_id = uuid4()
        response = client.get(f"/api/photos/{fake_id}/download", follow_redirects=False)

        assert response.status_code == status.HTTP_404_NOT_FOUND

    @patch("app.api.photos.StorageService")
    def test_download_photo_storage_error(
        self, mock_storage, client, db_session, sample_event, sample_photo
    ):
        """Testa erro ao gerar URL de download"""
        # Atualizar evento para permitir download gratuito
        sample_event.allow_free_download = True
        db_session.commit()

        # Mock do storage retornando None (erro)
        mock_storage_instance = Mock()
        mock_storage_instance.get_presigned_url.return_value = None
        mock_storage.return_value = mock_storage_instance

        # Tentar fazer download
        response = client.get(f"/api/photos/{sample_photo.id}/download", follow_redirects=False)

        assert response.status_code == status.HTTP_500_INTERNAL_SERVER_ERROR
        assert (
            "erro" in response.json()["detail"].lower()
            or "error" in response.json()["detail"].lower()
        )
