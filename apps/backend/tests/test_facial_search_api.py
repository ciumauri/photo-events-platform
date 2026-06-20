"""Testes para API de busca facial"""

import pytest
from unittest.mock import patch, Mock
from fastapi import status
from fastapi.testclient import TestClient
from uuid import uuid4
from io import BytesIO
import pickle
import numpy as np

from app.models.album import Album
from app.models.photo import Photo


class TestFacialSearchAPI:
    """Testes para endpoints de busca facial"""

    @patch("app.api.facial_search.AlbumRepository")
    @patch("app.api.facial_search.StorageService")
    @patch("app.api.facial_search.FaceRecognitionService")
    @patch("app.api.facial_search.PhotoService")
    def test_search_faces_success(
        self,
        mock_photo_service,
        mock_face_service,
        mock_storage,
        mock_album_repo,
        client: TestClient,
        db_session,
        sample_album: Album,
    ):
        """Testa busca facial com sucesso"""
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

        mock_face_instance = Mock()
        query_embedding = pickle.dumps(np.array([0.11] * 128))
        mock_face_instance.extract_face_embedding.return_value = query_embedding
        mock_face_instance.compare_faces_scored.return_value = [
            (True, 0.3, 70.0),
            (False, 0.9, 10.0),
        ]
        mock_face_service.return_value = mock_face_instance

        mock_photo_instance = Mock()
        mock_photo_instance.list_photos_for_facial_search.return_value = (
            sample_album.id,
            [photo1, photo2],
        )
        mock_photo_instance.get_facial_search_album_ids.return_value = (
            sample_album.id,
            [sample_album.id],
        )
        mock_photo_service.return_value = mock_photo_instance

        mock_album_repo.return_value.get_by_id.return_value = sample_album

        mock_storage_instance = Mock()
        mock_storage_instance.get_derivative_url.return_value = (
            "https://presigned-url.com/watermark.jpg"
        )
        mock_storage.return_value = mock_storage_instance

        image_file = BytesIO(b"fake_image_content")
        response = client.post(
            f"/api/facial-search/album/{sample_album.id}",
            files={"file": ("test.jpg", image_file, "image/jpeg")},
            params={"tolerance": 0.6},
        )

        assert response.status_code == status.HTTP_200_OK
        data = response.json()
        assert len(data["photos"]) == 1
        assert data["photos"][0]["id"] == str(photo1.id)
        assert data["photos"][0]["match_confidence"] == 70.0
        assert data["total_photos"] == 2
        assert data["indexed_photos"] == 2

    @patch("app.api.facial_search.FaceRecognitionService")
    def test_search_faces_no_face_detected(
        self, mock_face_service, client: TestClient, sample_album: Album
    ):
        mock_face_instance = Mock()
        mock_face_instance.extract_face_embedding.return_value = None
        mock_face_service.return_value = mock_face_instance

        image_file = BytesIO(b"fake_image_content")
        response = client.post(
            f"/api/facial-search/album/{sample_album.id}",
            files={"file": ("test.jpg", image_file, "image/jpeg")},
        )

        assert response.status_code == status.HTTP_400_BAD_REQUEST
        assert "Nenhuma face detectada" in response.json()["detail"]

    @patch("app.api.facial_search.FaceRecognitionService")
    def test_search_faces_invalid_file_type(
        self, mock_face_service, client: TestClient, sample_album: Album
    ):
        mock_face_service.return_value = Mock()
        text_file = BytesIO(b"not an image")

        response = client.post(
            f"/api/facial-search/album/{sample_album.id}",
            files={"file": ("test.txt", text_file, "text/plain")},
        )

        assert response.status_code == status.HTTP_400_BAD_REQUEST
        assert "imagem" in response.json()["detail"].lower()

    @patch("app.api.facial_search.PhotoService")
    def test_search_faces_no_photos_in_album(
        self, mock_photo_service, client: TestClient, sample_album: Album
    ):
        mock_photo_instance = Mock()
        mock_photo_instance.list_photos_for_facial_search.return_value = (
            sample_album.id,
            [],
        )
        mock_photo_instance.get_facial_search_album_ids.return_value = (
            sample_album.id,
            [sample_album.id],
        )
        mock_photo_service.return_value = mock_photo_instance

        with patch("app.api.facial_search.FaceRecognitionService") as mock_face_service:
            mock_face_instance = Mock()
            mock_face_instance.extract_face_embedding.return_value = pickle.dumps(
                np.array([0.1] * 128)
            )
            mock_face_service.return_value = mock_face_instance

            image_file = BytesIO(b"fake_image_content")
            response = client.post(
                f"/api/facial-search/album/{sample_album.id}",
                files={"file": ("test.jpg", image_file, "image/jpeg")},
            )

            assert response.status_code == status.HTTP_200_OK
            assert response.json()["photos"] == []
            assert response.json()["total_photos"] == 0

    @patch("app.api.facial_search.settings")
    @patch("app.api.facial_search.StorageService")
    @patch("app.api.facial_search.FaceRecognitionService")
    @patch("app.api.facial_search.PhotoService")
    def test_search_faces_no_embeddings_in_photos(
        self,
        mock_photo_service,
        mock_face_service,
        mock_storage,
        mock_settings,
        client: TestClient,
        db_session,
        sample_album: Album,
    ):
        mock_settings.celery_configured = True
        mock_settings.photo_face_embedding_enabled = True
        photo = Photo(
            id=uuid4(),
            album_id=sample_album.id,
            original_path="s3://bucket/photo.jpg",
            watermark_path="s3://bucket/photo_watermark.jpg",
            face_embedding=None,
        )
        db_session.add(photo)
        db_session.commit()

        mock_face_instance = Mock()
        mock_face_instance.extract_face_embedding.return_value = pickle.dumps(
            np.array([0.1] * 128)
        )
        mock_face_service.return_value = mock_face_instance

        mock_photo_instance = Mock()
        mock_photo_instance.list_photos_for_facial_search.return_value = (
            sample_album.id,
            [photo],
        )
        mock_photo_instance.get_facial_search_album_ids.return_value = (
            sample_album.id,
            [sample_album.id],
        )
        mock_photo_instance.schedule_album_face_embeddings.return_value = {"scheduled": 1}
        mock_photo_service.return_value = mock_photo_instance

        image_file = BytesIO(b"fake_image_content")
        response = client.post(
            f"/api/facial-search/album/{sample_album.id}",
            files={"file": ("test.jpg", image_file, "image/jpeg")},
        )

        assert response.status_code == status.HTTP_503_SERVICE_UNAVAILABLE
        assert "indexado" in response.json()["detail"].lower()
        mock_photo_instance.schedule_album_face_embeddings.assert_called_once_with(
            sample_album.id, force=True
        )

    @patch("app.api.facial_search.FaceRecognitionService")
    def test_search_faces_error_processing(
        self, mock_face_service, client: TestClient, sample_album: Album
    ):
        mock_face_instance = Mock()
        mock_face_instance.extract_face_embedding.side_effect = Exception("Erro ao processar")
        mock_face_service.return_value = mock_face_instance

        image_file = BytesIO(b"fake_image_content")
        response = client.post(
            f"/api/facial-search/album/{sample_album.id}",
            files={"file": ("test.jpg", image_file, "image/jpeg")},
        )

        assert response.status_code == status.HTTP_500_INTERNAL_SERVER_ERROR
        assert "Erro ao buscar fotos" in response.json()["detail"]

    @patch("app.api.facial_search.AlbumRepository")
    @patch("app.api.facial_search.StorageService")
    @patch("app.api.facial_search.FaceRecognitionService")
    @patch("app.api.facial_search.PhotoService")
    def test_search_faces_custom_tolerance(
        self,
        mock_photo_service,
        mock_face_service,
        mock_storage,
        mock_album_repo,
        client: TestClient,
        db_session,
        sample_album: Album,
    ):
        photo = Photo(
            id=uuid4(),
            album_id=sample_album.id,
            original_path="s3://bucket/photo.jpg",
            watermark_path="s3://bucket/photo_watermark.jpg",
            face_embedding=pickle.dumps(np.array([0.1] * 128)),
        )
        db_session.add(photo)
        db_session.commit()

        mock_face_instance = Mock()
        mock_face_instance.extract_face_embedding.return_value = pickle.dumps(
            np.array([0.11] * 128)
        )
        mock_face_instance.compare_faces_scored.return_value = [(True, 0.35, 65.0)]
        mock_face_service.return_value = mock_face_instance

        mock_photo_instance = Mock()
        mock_photo_instance.list_photos_for_facial_search.return_value = (
            sample_album.id,
            [photo],
        )
        mock_photo_instance.get_facial_search_album_ids.return_value = (
            sample_album.id,
            [sample_album.id],
        )
        mock_photo_service.return_value = mock_photo_instance
        mock_album_repo.return_value.get_by_id.return_value = sample_album

        mock_storage_instance = Mock()
        mock_storage_instance.get_derivative_url.return_value = (
            "https://presigned-url.com/watermark.jpg"
        )
        mock_storage.return_value = mock_storage_instance

        image_file = BytesIO(b"fake_image_content")
        response = client.post(
            f"/api/facial-search/album/{sample_album.id}",
            files={"file": ("test.jpg", image_file, "image/jpeg")},
            params={"tolerance": 0.4},
        )

        assert response.status_code == status.HTTP_200_OK
        mock_face_instance.compare_faces_scored.assert_called_once()
        call_args = mock_face_instance.compare_faces_scored.call_args
        assert call_args[1]["tolerance"] == 0.4
