"""Testes para API de busca facial"""

import pytest
from unittest.mock import patch, Mock, MagicMock
from fastapi import status
from fastapi.testclient import TestClient
from uuid import uuid4
from io import BytesIO
import pickle
import numpy as np

from app.models.user import User, UserRole
from app.models.album import Album, AlbumStatus
from app.models.photo import Photo
from app.core.auth import create_access_token
from datetime import datetime, timedelta


class TestFacialSearchAPI:
    """Testes para endpoints de busca facial"""

    @patch('app.api.facial_search.StorageService')
    @patch('app.api.facial_search.FaceRecognitionService')
    @patch('app.api.facial_search.PhotoService')
    def test_search_faces_success(
        self, 
        mock_photo_service, 
        mock_face_service, 
        mock_storage,
        client: TestClient,
        db_session,
        sample_album: Album
    ):
        """Testa busca facial com sucesso"""
        # Criar fotos com embeddings
        photo1 = Photo(
            id=uuid4(),
            album_id=sample_album.id,
            original_path="s3://bucket/photo1.jpg",
            watermark_path="s3://bucket/photo1_watermark.jpg",
            face_embedding=pickle.dumps(np.array([0.1] * 128)),
        )
        photo2 = Photo(
            id=uuid4(),
            album_id=sample_album.id,
            original_path="s3://bucket/photo2.jpg",
            watermark_path="s3://bucket/photo2_watermark.jpg",
            face_embedding=pickle.dumps(np.array([0.4] * 128)),
        )
        db_session.add_all([photo1, photo2])
        db_session.commit()

        # Mock do FaceRecognitionService
        mock_face_instance = Mock()
        query_embedding = pickle.dumps(np.array([0.11] * 128))
        mock_face_instance.extract_face_embedding.return_value = query_embedding
        mock_face_instance.compare_faces.return_value = [True, False]  # photo1 match, photo2 não
        mock_face_service.return_value = mock_face_instance

        # Mock do PhotoService
        mock_photo_instance = Mock()
        mock_photo_instance.list_photos_for_facial_search.return_value = [photo1, photo2]
        mock_photo_service.return_value = mock_photo_instance

        # Mock do StorageService
        mock_storage_instance = Mock()
        mock_storage_instance.get_derivative_url.return_value = "https://presigned-url.com/watermark.jpg"
        mock_storage.return_value = mock_storage_instance

        # Criar arquivo de imagem fake
        image_file = BytesIO(b"fake_image_content")
        image_file.name = "test.jpg"

        response = client.post(
            f"/api/facial-search/album/{sample_album.id}",
            files={"file": ("test.jpg", image_file, "image/jpeg")},
            params={"tolerance": 0.6},
        )

        assert response.status_code == status.HTTP_200_OK
        data = response.json()
        assert isinstance(data, list)
        assert len(data) == 1  # Apenas photo1 deve corresponder
        assert data[0]["id"] == str(photo1.id)

    @patch('app.api.facial_search.FaceRecognitionService')
    def test_search_faces_no_face_detected(
        self,
        mock_face_service,
        client: TestClient,
        db_session,
        sample_album: Album
    ):
        """Testa busca quando nenhuma face é detectada na imagem de busca"""
        # Mock do FaceRecognitionService retornando None
        mock_face_instance = Mock()
        mock_face_instance.extract_face_embedding.return_value = None
        mock_face_service.return_value = mock_face_instance

        image_file = BytesIO(b"fake_image_content")
        image_file.name = "test.jpg"

        response = client.post(
            f"/api/facial-search/album/{sample_album.id}",
            files={"file": ("test.jpg", image_file, "image/jpeg")},
        )

        assert response.status_code == status.HTTP_400_BAD_REQUEST
        assert "Nenhuma face detectada" in response.json()["detail"]

    @patch('app.api.facial_search.FaceRecognitionService')
    def test_search_faces_invalid_file_type(self, mock_face_service, client: TestClient, sample_album: Album):
        """Testa busca com tipo de arquivo inválido"""
        # Garante que o serviço existe (evita 503) para chegar na validação de tipo
        mock_face_service.return_value = Mock()
        text_file = BytesIO(b"not an image")
        text_file.name = "test.txt"

        response = client.post(
            f"/api/facial-search/album/{sample_album.id}",
            files={"file": ("test.txt", text_file, "text/plain")},
        )

        assert response.status_code == status.HTTP_400_BAD_REQUEST
        assert "imagem" in response.json()["detail"].lower()

    @patch('app.api.facial_search.PhotoService')
    def test_search_faces_no_photos_in_album(
        self,
        mock_photo_service,
        client: TestClient,
        db_session,
        sample_album: Album
    ):
        """Testa busca quando evento não tem fotos"""
        # Mock do PhotoService retornando lista vazia
        mock_photo_instance = Mock()
        mock_photo_instance.list_photos_for_facial_search.return_value = []
        mock_photo_service.return_value = mock_photo_instance

        # Mock do FaceRecognitionService
        with patch('app.api.facial_search.FaceRecognitionService') as mock_face_service:
            mock_face_instance = Mock()
            mock_face_instance.extract_face_embedding.return_value = pickle.dumps(np.array([0.1] * 128))
            mock_face_service.return_value = mock_face_instance

            image_file = BytesIO(b"fake_image_content")
            image_file.name = "test.jpg"

            response = client.post(
                f"/api/facial-search/album/{sample_album.id}",
                files={"file": ("test.jpg", image_file, "image/jpeg")},
            )

            assert response.status_code == status.HTTP_200_OK
            assert response.json() == []

    @patch('app.api.facial_search.settings')
    @patch('app.api.facial_search.StorageService')
    @patch('app.api.facial_search.FaceRecognitionService')
    @patch('app.api.facial_search.PhotoService')
    def test_search_faces_no_embeddings_in_photos(
        self,
        mock_photo_service,
        mock_face_service,
        mock_storage,
        mock_settings,
        client: TestClient,
        db_session,
        sample_album: Album
    ):
        """Testa busca quando fotos não têm embeddings"""
        mock_settings.celery_configured = True
        mock_settings.photo_face_embedding_enabled = True
        # Criar foto sem embedding
        photo = Photo(
            id=uuid4(),
            album_id=sample_album.id,
            original_path="s3://bucket/photo.jpg",
            watermark_path="s3://bucket/photo_watermark.jpg",
            face_embedding=None,  # Sem embedding
        )
        db_session.add(photo)
        db_session.commit()

        # Mock do FaceRecognitionService
        mock_face_instance = Mock()
        mock_face_instance.extract_face_embedding.return_value = pickle.dumps(np.array([0.1] * 128))
        mock_face_service.return_value = mock_face_instance

        # Mock do PhotoService
        mock_photo_instance = Mock()
        mock_photo_instance.list_photos_for_facial_search.return_value = [photo]
        mock_photo_instance.schedule_album_face_embeddings.return_value = {"scheduled": 1}
        mock_photo_service.return_value = mock_photo_instance

        image_file = BytesIO(b"fake_image_content")
        image_file.name = "test.jpg"

        response = client.post(
            f"/api/facial-search/album/{sample_album.id}",
            files={"file": ("test.jpg", image_file, "image/jpeg")},
        )

        assert response.status_code == status.HTTP_503_SERVICE_UNAVAILABLE
        assert "indexado" in response.json()["detail"].lower()
        mock_photo_instance.schedule_album_face_embeddings.assert_called_once_with(sample_album.id)

    @patch('app.api.facial_search.FaceRecognitionService')
    def test_search_faces_error_processing(
        self,
        mock_face_service,
        client: TestClient,
        sample_album: Album
    ):
        """Testa tratamento de erro durante processamento"""
        # Mock do FaceRecognitionService lançando exceção
        mock_face_instance = Mock()
        mock_face_instance.extract_face_embedding.side_effect = Exception("Erro ao processar")
        mock_face_service.return_value = mock_face_instance

        image_file = BytesIO(b"fake_image_content")
        image_file.name = "test.jpg"

        response = client.post(
            f"/api/facial-search/album/{sample_album.id}",
            files={"file": ("test.jpg", image_file, "image/jpeg")},
        )

        assert response.status_code == status.HTTP_500_INTERNAL_SERVER_ERROR
        assert "Erro ao buscar fotos" in response.json()["detail"]

    @patch('app.api.facial_search.StorageService')
    @patch('app.api.facial_search.FaceRecognitionService')
    @patch('app.api.facial_search.PhotoService')
    def test_search_faces_custom_tolerance(
        self,
        mock_photo_service,
        mock_face_service,
        mock_storage,
        client: TestClient,
        db_session,
        sample_album: Album
    ):
        """Testa busca com tolerância customizada"""
        photo = Photo(
            id=uuid4(),
            album_id=sample_album.id,
            original_path="s3://bucket/photo.jpg",
            watermark_path="s3://bucket/photo_watermark.jpg",
            face_embedding=pickle.dumps(np.array([0.1] * 128)),
        )
        db_session.add(photo)
        db_session.commit()

        # Mock do FaceRecognitionService
        mock_face_instance = Mock()
        mock_face_instance.extract_face_embedding.return_value = pickle.dumps(np.array([0.11] * 128))
        mock_face_instance.compare_faces.return_value = [True]
        mock_face_service.return_value = mock_face_instance

        # Mock do PhotoService
        mock_photo_instance = Mock()
        mock_photo_instance.list_photos_for_facial_search.return_value = [photo]
        mock_photo_service.return_value = mock_photo_instance

        # Mock do StorageService
        mock_storage_instance = Mock()
        mock_storage_instance.get_derivative_url.return_value = "https://presigned-url.com/watermark.jpg"
        mock_storage.return_value = mock_storage_instance

        image_file = BytesIO(b"fake_image_content")
        image_file.name = "test.jpg"

        # Testar com tolerância customizada
        response = client.post(
            f"/api/facial-search/album/{sample_album.id}",
            files={"file": ("test.jpg", image_file, "image/jpeg")},
            params={"tolerance": 0.4},  # Tolerância mais estrita
        )

        assert response.status_code == status.HTTP_200_OK
        # Verificar que compare_faces foi chamado com a tolerância correta
        mock_face_instance.compare_faces.assert_called_once()
        call_args = mock_face_instance.compare_faces.call_args
        assert call_args[1]["tolerance"] == 0.4
