"""Testes para rotas de fotos da API"""

import pytest
from unittest.mock import patch, Mock
from fastapi import status
from uuid import uuid4
from io import BytesIO

from app.models.user import User, UserRole, UserPlan
from app.models.album import Album, AlbumStatus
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
        # Criar albumo
        album = Album(
            id=uuid4(),
            photographer_id=sample_photographer.id,
            name="Test Album",
            date=datetime.now() + timedelta(days=30),
            status=AlbumStatus.PUBLISHED,
        )
        db_session.add(album)
        db_session.commit()

        # Mock dos serviços
        mock_storage_instance = Mock()
        mock_storage_instance.upload_photo.side_effect = [
            "s3://bucket/original.jpg",
            "s3://bucket/watermark.jpg",
            "s3://bucket/thumbnail.jpg",
        ]
        mock_storage_instance.get_derivative_url.return_value = (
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
            f"/api/photos/upload/{album.id}",
            headers={"Authorization": f"Bearer {token}"},
            files={"file": ("test.jpg", BytesIO(b"fake_image"), "image/jpeg")},
        )

        assert response.status_code == status.HTTP_201_CREATED
        data = response.json()
        assert "id" in data
        assert data["album_id"] == str(album.id)
        assert "watermark_url" in data

    @patch("app.api.photos.StorageService")
    @patch("app.services.photo_service.ThumbnailService")
    @patch("app.services.photo_service.StorageService")
    @patch("app.services.photo_service.WatermarkService")
    def test_upload_photo_duplicate_returns_409(
        self,
        mock_watermark,
        mock_storage_service,
        mock_thumbnail,
        mock_storage_api,
        client,
        db_session,
        sample_photographer,
    ):
        album = Album(
            id=uuid4(),
            photographer_id=sample_photographer.id,
            name="Dup API Album",
            date=datetime.now() + timedelta(days=30),
            status=AlbumStatus.PUBLISHED,
        )
        db_session.add(album)
        db_session.commit()

        from app.utils.photo_content_hash import compute_photo_content_hash

        content = b"duplicate-for-api"
        db_session.add(
            Photo(
                id=uuid4(),
                album_id=album.id,
                content_hash=compute_photo_content_hash(content),
                processing_status="ready",
                original_path="s3://b/o.jpg",
                watermark_path="s3://b/w.jpg",
            )
        )
        db_session.commit()

        mock_storage_instance = Mock()
        mock_storage_service.return_value = mock_storage_instance
        mock_storage_api.return_value = mock_storage_instance
        mock_watermark.return_value = Mock(apply_watermark=Mock(return_value=b"wm"))
        mock_thumbnail.return_value = Mock(generate_thumbnail=Mock(return_value=b"thumb"))

        token = create_access_token({
            "sub": str(sample_photographer.id),
            "email": sample_photographer.email,
            "role": sample_photographer.role.value,
        })
        response = client.post(
            f"/api/photos/upload/{album.id}",
            headers={"Authorization": f"Bearer {token}"},
            files={"file": ("test.jpg", BytesIO(content), "image/jpeg")},
        )
        assert response.status_code == status.HTTP_409_CONFLICT
        assert "já foi enviada" in response.json()["detail"].lower()

    def test_upload_photo_not_photographer(self, client, sample_user, sample_album):
        """Testa upload quando usuário não é fotógrafo"""
        token_data = {
            "sub": str(sample_user.id),
            "email": sample_user.email,
            "role": sample_user.role.value,  # CLIENT, não PHOTOGRAPHER
        }
        token = create_access_token(token_data)

        response = client.post(
            f"/api/photos/upload/{sample_album.id}",
            headers={"Authorization": f"Bearer {token}"},
            files={"file": ("test.jpg", BytesIO(b"fake_image"), "image/jpeg")},
        )

        assert response.status_code == status.HTTP_403_FORBIDDEN

    def test_upload_photo_invalid_file_type(self, client, sample_photographer, sample_album):
        """Testa upload com tipo de arquivo inválido"""
        token_data = {
            "sub": str(sample_photographer.id),
            "email": sample_photographer.email,
            "role": sample_photographer.role.value,
        }
        token = create_access_token(token_data)

        response = client.post(
            f"/api/photos/upload/{sample_album.id}",
            headers={"Authorization": f"Bearer {token}"},
            files={"file": ("test.pdf", BytesIO(b"fake_pdf"), "application/pdf")},
        )

        assert response.status_code == status.HTTP_400_BAD_REQUEST
        assert "imagem" in response.json()["detail"].lower()

    @patch("app.api.photos.StorageService")
    @patch("app.services.photo_service.ThumbnailService")
    @patch("app.services.photo_service.StorageService")
    @patch("app.services.photo_service.WatermarkService")
    def test_upload_photo_treat_with_ai_free_plan_forbidden(
        self, mock_watermark, mock_storage_svc, mock_thumbnail, mock_storage_api,
        client, db_session, sample_photographer, sample_album
    ):
        """Upload com treat_with_ai=true e plano FREE retorna 403."""
        # sample_photographer tem plan=FREE por padrão
        mock_storage_instance = Mock()
        mock_storage_instance.upload_photo.side_effect = [
            "s3://b/o.jpg", "s3://b/w.jpg", "s3://b/t.jpg"
        ]
        mock_storage_instance.get_derivative_url.return_value = "https://presigned.com/w.jpg"
        mock_storage_svc.return_value = mock_storage_instance
        mock_storage_api.return_value = mock_storage_instance
        mock_watermark.return_value = Mock(apply_watermark=Mock(return_value=b"wm"))
        mock_thumbnail.return_value = Mock(generate_thumbnail=Mock(return_value=b"thumb"))

        token = create_access_token({
            "sub": str(sample_photographer.id),
            "email": sample_photographer.email,
            "role": sample_photographer.role.value,
        })
        response = client.post(
            f"/api/photos/upload/{sample_album.id}",
            headers={"Authorization": f"Bearer {token}"},
            files={"file": ("test.jpg", BytesIO(b"fake"), "image/jpeg")},
            params={"treat_with_ai": "true"},
        )
        assert response.status_code == status.HTTP_403_FORBIDDEN
        assert "IA" in response.json()["detail"] or "plano" in response.json()["detail"].lower()

    @patch("app.api.photos.StorageService")
    def test_list_photos_by_album(self, mock_storage, client, db_session, sample_album):
        """Testa listagem de fotos de um albumo"""
        # Criar fotos
        photo1 = Photo(
            id=uuid4(),
            album_id=sample_album.id,
            original_path="s3://bucket/photo1.jpg",
            watermark_path="s3://bucket/watermark1.jpg",
        )
        photo2 = Photo(
            id=uuid4(),
            album_id=sample_album.id,
            original_path="s3://bucket/photo2.jpg",
            watermark_path="s3://bucket/watermark2.jpg",
        )
        db_session.add_all([photo1, photo2])
        db_session.commit()

        # Mock do storage
        mock_storage_instance = Mock()
        mock_storage_instance.get_derivative_url.return_value = (
            "https://presigned-url.com/watermark.jpg"
        )
        mock_storage.return_value = mock_storage_instance

        response = client.get(f"/api/photos/album/{sample_album.id}")

        assert response.status_code == status.HTTP_200_OK
        data = response.json()
        assert isinstance(data, dict)
        assert len(data["items"]) >= 2
        assert data["total"] >= 2
        assert data["page"] == 1
        assert data["has_more"] is False

    @patch("app.api.photos.StorageService")
    def test_list_photos_by_album_pagination(self, mock_storage, client, db_session, sample_album):
        """Paginação da listagem por álbum"""
        for i in range(5):
            db_session.add(
                Photo(
                    id=uuid4(),
                    album_id=sample_album.id,
                    original_path=f"s3://bucket/photo{i}.jpg",
                    watermark_path=f"s3://bucket/wm{i}.jpg",
                )
            )
        db_session.commit()

        mock_storage_instance = Mock()
        mock_storage_instance.get_derivative_url.return_value = "https://presigned-url.com/w.jpg"
        mock_storage.return_value = mock_storage_instance

        r1 = client.get(f"/api/photos/album/{sample_album.id}?page=1&page_size=2")
        assert r1.status_code == 200
        d1 = r1.json()
        assert len(d1["items"]) == 2
        assert d1["total"] >= 5
        assert d1["has_more"] is True

        r2 = client.get(f"/api/photos/album/{sample_album.id}?page=2&page_size=2")
        assert len(r2.json()["items"]) == 2

    @patch("app.api.photos.StorageService")
    def test_get_photo_by_id(self, mock_storage, client, sample_photo):
        """Testa obtenção de foto por ID"""
        # Mock do storage
        mock_storage_instance = Mock()
        mock_storage_instance.get_derivative_url.return_value = (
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

    @patch("app.api.photos.StorageService")
    def test_get_photo_original_image_success(self, mock_storage, client, sample_photographer, sample_album, sample_photo):
        """Fotógrafo dono do álbum obtém bytes da imagem original para editor."""
        mock_storage_instance = Mock()
        mock_storage_instance.download_file.return_value = b"image_bytes_content"
        mock_storage.return_value = mock_storage_instance

        token = create_access_token({
            "sub": str(sample_photographer.id),
            "email": sample_photographer.email,
            "role": sample_photographer.role.value,
        })
        response = client.get(
            f"/api/photos/{sample_photo.id}/image",
            headers={"Authorization": f"Bearer {token}"},
        )
        assert response.status_code == status.HTTP_200_OK
        assert response.content == b"image_bytes_content"
        assert "image/" in response.headers.get("content-type", "")

    @patch("app.api.photos.StorageService")
    def test_get_photo_original_image_not_owner_403(self, mock_storage, client, db_session, sample_album, sample_user):
        """Usuário que não é dono do álbum recebe 403 ao pedir imagem original."""
        photo = Photo(
            id=uuid4(),
            album_id=sample_album.id,
            original_path="s3://bucket/photo.jpg",
            watermark_path="s3://bucket/w.jpg",
        )
        db_session.add(photo)
        db_session.commit()
        token = create_access_token({
            "sub": str(sample_user.id),
            "email": sample_user.email,
            "role": sample_user.role.value,
        })
        response = client.get(
            f"/api/photos/{photo.id}/image",
            headers={"Authorization": f"Bearer {token}"},
        )
        assert response.status_code == status.HTTP_403_FORBIDDEN

    @patch("app.services.photo_service.StorageService")
    def test_delete_photo_success(self, mock_storage, client, db_session, sample_photographer):
        """Testa deleção de foto com sucesso"""
        # Criar albumo e foto
        album = Album(
            id=uuid4(),
            photographer_id=sample_photographer.id,
            name="Test Album",
            date=datetime.now(),
            status=AlbumStatus.PUBLISHED,
        )
        db_session.add(album)
        db_session.flush()

        photo = Photo(
            id=uuid4(),
            album_id=album.id,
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
        # Criar albumo de outro fotógrafo
        album = Album(
            id=uuid4(),
            photographer_id=sample_photographer.id,
            name="Other Album",
            date=datetime.now(),
            status=AlbumStatus.PUBLISHED,
        )
        db_session.add(album)
        db_session.flush()

        photo = Photo(
            id=uuid4(),
            album_id=album.id,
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
    def test_download_photo_subalbum_inherits_parent_allow_free_download(
        self, mock_storage, client, db_session, sample_photographer
    ):
        """Foto em subálbum: download livre se o pai tiver allow_free_download (flag no filho False)."""
        parent = Album(
            id=uuid4(),
            photographer_id=sample_photographer.id,
            name="Pasta pai",
            date=datetime.now() + timedelta(days=1),
            status=AlbumStatus.PUBLISHED,
            allows_subalbums=True,
            allow_free_download=True,
            price_per_photo=Decimal("5.00"),
        )
        db_session.add(parent)
        db_session.flush()
        child = Album(
            id=uuid4(),
            photographer_id=sample_photographer.id,
            name="Sessão",
            date=datetime.now() + timedelta(days=1),
            status=AlbumStatus.PUBLISHED,
            parent_album_id=parent.id,
            allow_free_download=False,
            price_per_photo=Decimal("5.00"),
        )
        db_session.add(child)
        db_session.flush()
        photo = Photo(
            id=uuid4(),
            album_id=child.id,
            original_path="s3://bucket/original.jpg",
            watermark_path="s3://bucket/watermark.jpg",
        )
        db_session.add(photo)
        db_session.commit()

        mock_storage_instance = Mock()
        mock_storage_instance.get_presigned_url.return_value = (
            "https://presigned-url.com/original.jpg"
        )
        mock_storage.return_value = mock_storage_instance

        response = client.get(f"/api/photos/{photo.id}/download")
        assert response.status_code == status.HTTP_200_OK
        assert "download_url" in response.json()

    @patch("app.api.photos.StorageService")
    def test_download_photo_with_allow_free_download(
        self, mock_storage, client, db_session, sample_album, sample_photo
    ):
        """Testa download quando albumo permite download gratuito"""
        # Atualizar albumo para permitir download gratuito
        sample_album.allow_free_download = True
        db_session.commit()

        # Mock do storage
        mock_storage_instance = Mock()
        mock_storage_instance.get_presigned_url.return_value = (
            "https://presigned-url.com/original.jpg"
        )
        mock_storage.return_value = mock_storage_instance

        # Fazer download sem autenticação (deve funcionar)
        response = client.get(f"/api/photos/{sample_photo.id}/download")

        assert response.status_code == status.HTTP_200_OK
        data = response.json()
        assert "download_url" in data
        assert "presigned-url.com" in data["download_url"]

    @patch("app.api.photos.StorageService")
    def test_download_photo_with_zero_price(
        self, mock_storage, client, db_session, sample_album, sample_photo
    ):
        """Testa download quando preço por foto é 0.00"""
        # Atualizar albumo para ter preço zero
        from decimal import Decimal

        sample_album.price_per_photo = Decimal("0.00")
        db_session.commit()

        # Mock do storage
        mock_storage_instance = Mock()
        mock_storage_instance.get_presigned_url.return_value = (
            "https://presigned-url.com/original.jpg"
        )
        mock_storage.return_value = mock_storage_instance

        # Fazer download sem autenticação (deve funcionar)
        response = client.get(f"/api/photos/{sample_photo.id}/download")

        assert response.status_code == status.HTTP_200_OK
        data = response.json()
        assert "download_url" in data

    @patch("app.api.photos.StorageService")
    def test_download_photo_purchased(
        self, mock_storage, client, db_session, sample_user, sample_album, sample_photo
    ):
        """Testa download quando usuário comprou a foto"""
        # Criar pedido pago com a foto
        from decimal import Decimal

        order = Order(
            id=uuid4(),
            user_id=sample_user.id,
            album_id=sample_album.id,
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
        )

        assert response.status_code == status.HTTP_200_OK
        data = response.json()
        assert "download_url" in data

    @patch("app.api.photos.StorageService")
    def test_list_purchased_photos_success(
        self, mock_storage, client, db_session, sample_user, sample_album, sample_photo
    ):
        """Lista fotos compradas (pedido PAID) para o utilizador autenticado."""
        order = Order(
            id=uuid4(),
            user_id=sample_user.id,
            album_id=sample_album.id,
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

        mock_storage_instance = Mock()
        mock_storage_instance.get_derivative_url.return_value = (
            "https://presigned-url.com/watermark.jpg"
        )
        mock_storage.return_value = mock_storage_instance

        token_data = {
            "sub": str(sample_user.id),
            "email": sample_user.email,
            "role": sample_user.role.value,
        }
        token = create_access_token(token_data)

        response = client.get(
            "/api/photos/purchased",
            headers={"Authorization": f"Bearer {token}"},
        )

        assert response.status_code == status.HTTP_200_OK
        data = response.json()
        assert len(data) == 1
        assert data[0]["photo"]["id"] == str(sample_photo.id)
        assert data[0]["album"]["id"] == str(sample_album.id)

    def test_list_purchased_photos_unauthorized(self, client):
        """Sem token, /purchased deve retornar 401."""
        response = client.get("/api/photos/purchased")
        assert response.status_code == status.HTTP_401_UNAUTHORIZED

    @patch("app.api.photos.StorageService")
    def test_download_zip_purchased_photos(
        self, mock_storage, client, db_session, sample_user, sample_album, sample_photo
    ):
        """POST /download-zip devolve um ZIP com fotos compradas."""
        import zipfile
        from io import BytesIO

        order = Order(
            id=uuid4(),
            user_id=sample_user.id,
            album_id=sample_album.id,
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

        mock_storage_instance = Mock()
        mock_storage_instance.download_file.return_value = b"\xff\xd8\xff\xe0fakejpeg"
        mock_storage.return_value = mock_storage_instance

        token_data = {
            "sub": str(sample_user.id),
            "email": sample_user.email,
            "role": sample_user.role.value,
        }
        token = create_access_token(token_data)

        response = client.post(
            "/api/photos/download-zip",
            headers={"Authorization": f"Bearer {token}"},
            json={"photo_ids": [str(sample_photo.id)]},
        )

        assert response.status_code == status.HTTP_200_OK
        assert "zip" in (response.headers.get("content-type") or "").lower()
        zf = zipfile.ZipFile(BytesIO(response.content))
        names = zf.namelist()
        assert len(names) == 1
        assert str(sample_photo.id) in names[0]

    @patch("app.api.photos.StorageService")
    def test_download_photo_denied_no_permission(
        self, mock_storage, client, db_session, sample_user, sample_album, sample_photo
    ):
        """Testa download negado quando usuário não tem permissão"""
        # Álbum com preço e sem download gratuito
        from decimal import Decimal

        sample_album.price_per_photo = Decimal("50.00")
        sample_album.allow_free_download = False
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
        response = client.get(f"/api/photos/{fake_id}/download")

        assert response.status_code == status.HTTP_404_NOT_FOUND

    @patch("app.api.photos.StorageService")
    def test_download_photo_storage_error(
        self, mock_storage, client, db_session, sample_album, sample_photo
    ):
        """Testa erro ao gerar URL de download"""
        # Atualizar albumo para permitir download gratuito
        sample_album.allow_free_download = True
        db_session.commit()

        # Mock do storage retornando None (erro)
        mock_storage_instance = Mock()
        mock_storage_instance.get_presigned_url.return_value = None
        mock_storage.return_value = mock_storage_instance

        # Tentar fazer download
        response = client.get(f"/api/photos/{sample_photo.id}/download")

        assert response.status_code == status.HTTP_500_INTERNAL_SERVER_ERROR
        assert (
            "erro" in response.json()["detail"].lower()
            or "error" in response.json()["detail"].lower()
        )

    def test_share_download_link_unauthorized(self, client, sample_photo):
        """POST /share-download-link exige autenticação."""
        response = client.post(
            "/api/photos/share-download-link",
            json={"photo_ids": [str(sample_photo.id)]},
        )
        assert response.status_code == status.HTTP_401_UNAUTHORIZED

    @patch("app.api.photos.StorageService")
    def test_share_download_link_forbidden_without_purchase(
        self, mock_storage, client, db_session, sample_user, sample_album, sample_photo
    ):
        """Sem compra PAID, não pode gerar link de partilha em álbum pago."""
        sample_album.allow_free_download = False
        sample_album.price_per_photo = Decimal("10.00")
        db_session.commit()

        token_data = {
            "sub": str(sample_user.id),
            "email": sample_user.email,
            "role": sample_user.role.value,
        }
        token = create_access_token(token_data)

        response = client.post(
            "/api/photos/share-download-link",
            headers={"Authorization": f"Bearer {token}"},
            json={"photo_ids": [str(sample_photo.id)]},
        )
        assert response.status_code == status.HTTP_403_FORBIDDEN

    @patch("app.api.photos.StorageService")
    def test_share_download_zip_anonymous_with_valid_share_token(
        self, mock_storage, client, db_session, sample_user, sample_album, sample_photo
    ):
        """Fluxo: comprador gera token; GET /share-download sem auth devolve ZIP."""
        import zipfile
        from io import BytesIO

        sample_album.allow_free_download = False
        sample_album.price_per_photo = Decimal("10.00")
        db_session.commit()

        order = Order(
            id=uuid4(),
            user_id=sample_user.id,
            album_id=sample_album.id,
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

        mock_storage_instance = Mock()
        mock_storage_instance.download_file.return_value = b"\xff\xd8\xff\xe0fakejpeg"
        mock_storage.return_value = mock_storage_instance

        token_data = {
            "sub": str(sample_user.id),
            "email": sample_user.email,
            "role": sample_user.role.value,
        }
        access = create_access_token(token_data)

        r_link = client.post(
            "/api/photos/share-download-link",
            headers={"Authorization": f"Bearer {access}"},
            json={"photo_ids": [str(sample_photo.id)]},
        )
        assert r_link.status_code == status.HTTP_200_OK
        share_token = r_link.json()["token"]

        r_zip = client.get("/api/photos/share-download", params={"token": share_token})
        assert r_zip.status_code == status.HTTP_200_OK
        assert "zip" in (r_zip.headers.get("content-type") or "").lower()
        zf = zipfile.ZipFile(BytesIO(r_zip.content))
        assert len(zf.namelist()) == 1

    @patch("app.api.photos.StorageService")
    def test_share_download_manifest_anonymous_with_valid_share_token(
        self, mock_storage, client, db_session, sample_user, sample_album, sample_photo
    ):
        """GET /share-download-manifest devolve URLs pré-assinadas (sem ZIP)."""
        sample_album.allow_free_download = False
        sample_album.price_per_photo = Decimal("10.00")
        db_session.commit()

        order = Order(
            id=uuid4(),
            user_id=sample_user.id,
            album_id=sample_album.id,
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

        mock_storage_instance = Mock()
        mock_storage_instance.get_presigned_url.return_value = "https://presigned.example/original.jpg"
        mock_storage.return_value = mock_storage_instance

        token_data = {
            "sub": str(sample_user.id),
            "email": sample_user.email,
            "role": sample_user.role.value,
        }
        access = create_access_token(token_data)

        r_link = client.post(
            "/api/photos/share-download-link",
            headers={"Authorization": f"Bearer {access}"},
            json={"photo_ids": [str(sample_photo.id)]},
        )
        assert r_link.status_code == status.HTTP_200_OK
        share_token = r_link.json()["token"]

        r_m = client.get("/api/photos/share-download-manifest", params={"token": share_token})
        assert r_m.status_code == status.HTTP_200_OK
        body = r_m.json()
        assert "photos" in body
        assert len(body["photos"]) == 1
        assert body["photos"][0]["photo_id"] == str(sample_photo.id)
        assert body["photos"][0]["download_url"] == "https://presigned.example/original.jpg"
        skwargs = mock_storage_instance.get_presigned_url.call_args.kwargs
        assert str(sample_photo.id) in skwargs.get("attachment_filename", "")

    def test_share_download_invalid_token(self, client):
        """Token inválido deve devolver 403."""
        response = client.get(
            "/api/photos/share-download",
            params={"token": "not-a-valid-jwt-at-all"},
        )
        assert response.status_code == status.HTTP_403_FORBIDDEN
