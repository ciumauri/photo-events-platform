"""Testes para FaceRecognitionService"""

import pytest
from unittest.mock import Mock, patch, MagicMock
from io import BytesIO
import numpy as np
import pickle
import sys

# Mock face_recognition antes de importar o serviço
if 'face_recognition' not in sys.modules:
    sys.modules['face_recognition'] = MagicMock()

from app.services.face_recognition_service import FaceRecognitionService


class TestFaceRecognitionService:
    """Testes para FaceRecognitionService"""

    @patch('app.services.face_recognition_service.face_recognition')
    def test_extract_face_embedding_success(self, mock_face_recognition):
        """Testa extração de embedding facial com sucesso"""
        # Mock do face_recognition - criar array com exatamente 128 dimensões
        mock_encoding = np.array([0.1] * 128)  # 128 dimensões
        mock_face_recognition.face_encodings.return_value = [mock_encoding]
        mock_face_recognition.load_image_file.return_value = np.array([[1, 2, 3]])

        service = FaceRecognitionService()
        image_bytes = b"fake_image_bytes"

        result = service.extract_face_embedding(image_bytes)

        assert result is not None
        assert isinstance(result, bytes)
        # Verificar que pode ser deserializado
        deserialized = pickle.loads(result)
        assert isinstance(deserialized, np.ndarray)
        assert len(deserialized) == 128

    @patch('app.services.face_recognition_service.face_recognition')
    def test_extract_face_embedding_no_face(self, mock_face_recognition):
        """Testa extração quando nenhuma face é encontrada"""
        mock_face_recognition.face_encodings.return_value = []
        mock_face_recognition.load_image_file.return_value = np.array([[1, 2, 3]])

        service = FaceRecognitionService()
        image_bytes = b"fake_image_bytes"

        result = service.extract_face_embedding(image_bytes)

        assert result is None

    @patch('app.services.face_recognition_service.face_recognition')
    def test_extract_face_embedding_error(self, mock_face_recognition):
        """Testa tratamento de erro na extração"""
        mock_face_recognition.load_image_file.side_effect = Exception("Erro ao carregar imagem")

        service = FaceRecognitionService()
        image_bytes = b"fake_image_bytes"

        result = service.extract_face_embedding(image_bytes)

        assert result is None

    @patch('app.services.face_recognition_service.face_recognition')
    def test_extract_multiple_face_embeddings_success(self, mock_face_recognition):
        """Testa extração de múltiplos embeddings"""
        mock_encoding1 = np.array([0.1] * 128)
        mock_encoding2 = np.array([0.4] * 128)
        mock_face_recognition.face_encodings.return_value = [mock_encoding1, mock_encoding2]
        mock_face_recognition.load_image_file.return_value = np.array([[1, 2, 3]])

        service = FaceRecognitionService()
        image_bytes = b"fake_image_bytes"

        result = service.extract_multiple_face_embeddings(image_bytes)

        assert len(result) == 2
        assert all(isinstance(emb, bytes) for emb in result)

    @patch('app.services.face_recognition_service.face_recognition')
    def test_extract_multiple_face_embeddings_no_faces(self, mock_face_recognition):
        """Testa extração quando nenhuma face é encontrada"""
        mock_face_recognition.face_encodings.return_value = []
        mock_face_recognition.load_image_file.return_value = np.array([[1, 2, 3]])

        service = FaceRecognitionService()
        image_bytes = b"fake_image_bytes"

        result = service.extract_multiple_face_embeddings(image_bytes)

        assert result == []

    @patch('app.services.face_recognition_service.face_recognition')
    def test_compare_faces_match(self, mock_face_recognition):
        """Testa comparação de faces com match"""
        # Criar embeddings similares
        query_encoding = np.array([0.1] * 128)
        photo_encoding = np.array([0.11] * 128)  # Similar
        
        query_embedding = pickle.dumps(query_encoding)
        photo_embeddings = [pickle.dumps(photo_encoding)]

        # Mock face_distance para retornar distância pequena (match)
        mock_face_recognition.face_distance.return_value = [0.3]  # Menor que tolerance 0.6

        service = FaceRecognitionService()
        result = service.compare_faces(query_embedding, photo_embeddings, tolerance=0.6)

        assert len(result) == 1
        assert result[0] is True

    @patch('app.services.face_recognition_service.face_recognition')
    def test_compare_faces_no_match(self, mock_face_recognition):
        """Testa comparação de faces sem match"""
        # Criar embeddings diferentes
        query_encoding = np.array([0.1] * 128)
        photo_encoding = np.array([0.9] * 128)  # Muito diferente
        
        query_embedding = pickle.dumps(query_encoding)
        photo_embeddings = [pickle.dumps(photo_encoding)]

        # Mock face_distance para retornar distância grande (no match)
        mock_face_recognition.face_distance.return_value = [0.9]  # Maior que tolerance 0.6

        service = FaceRecognitionService()
        result = service.compare_faces(query_embedding, photo_embeddings, tolerance=0.6)

        assert len(result) == 1
        assert result[0] is False

    @patch('app.services.face_recognition_service.face_recognition')
    def test_compare_faces_multiple_photos(self, mock_face_recognition):
        """Testa comparação com múltiplas fotos"""
        query_encoding = np.array([0.1] * 128)
        query_embedding = pickle.dumps(query_encoding)

        # Criar múltiplos embeddings
        photo1_encoding = np.array([0.11] * 128)  # Similar
        photo2_encoding = np.array([0.9] * 128)  # Diferente
        photo3_encoding = np.array([0.12] * 128)  # Similar
        
        photo_embeddings = [
            pickle.dumps(photo1_encoding),
            pickle.dumps(photo2_encoding),
            pickle.dumps(photo3_encoding),
        ]

        # Mock face_distance para retornar distâncias diferentes
        mock_face_recognition.face_distance.side_effect = [
            [0.3],  # Match
            [0.9],  # No match
            [0.4],  # Match
        ]

        service = FaceRecognitionService()
        result = service.compare_faces(query_embedding, photo_embeddings, tolerance=0.6)

        assert len(result) == 3
        assert result[0] is True  # Match
        assert result[1] is False  # No match
        assert result[2] is True  # Match

    def test_compare_faces_empty_query(self):
        """Testa comparação com query vazia"""
        service = FaceRecognitionService()
        photo_embeddings = [b"fake_embedding"]

        result = service.compare_faces(None, photo_embeddings)

        assert result == [False]

    def test_compare_faces_empty_photos(self):
        """Testa comparação com lista de fotos vazia"""
        service = FaceRecognitionService()
        query_embedding = b"fake_embedding"

        result = service.compare_faces(query_embedding, [])

        assert result == []

    @patch('app.services.face_recognition_service.face_recognition')
    def test_compare_faces_error_deserializing(self, mock_face_recognition):
        """Testa tratamento de erro ao deserializar embedding"""
        query_embedding = b"invalid_pickle"
        photo_embeddings = [b"invalid_pickle"]

        service = FaceRecognitionService()
        result = service.compare_faces(query_embedding, photo_embeddings)

        assert result == [False]

    @patch('app.services.face_recognition_service.face_recognition')
    def test_compare_faces_multiple_faces_in_photo(self, mock_face_recognition):
        """Match quando a selfie corresponde a qualquer face indexada na foto."""
        service = FaceRecognitionService()
        query = pickle.dumps(np.array([0.1] * 128))
        first_face = pickle.dumps(np.array([0.9] * 128))
        second_face = pickle.dumps(np.array([0.11] * 128))
        photo_embeddings = [pickle.dumps([pickle.loads(first_face), pickle.loads(second_face)])]

        mock_face_recognition.face_distance.side_effect = [[0.9], [0.3]]

        results = service.compare_faces(query, photo_embeddings, tolerance=0.6)
        assert results == [True]

    @patch('app.services.face_recognition_service.face_recognition')
    def test_find_matching_photos(self, mock_face_recognition):
        """Testa busca de fotos que correspondem"""
        query_encoding = np.array([0.1] * 128)
        query_embedding = pickle.dumps(query_encoding)

        photo1_encoding = np.array([0.11] * 128)  # Similar
        photo2_encoding = np.array([0.9] * 128)  # Diferente
        photo3_encoding = np.array([0.12] * 128)  # Similar
        
        photo_embeddings = [
            pickle.dumps(photo1_encoding),
            pickle.dumps(photo2_encoding),
            pickle.dumps(photo3_encoding),
        ]

        # Mock face_distance
        mock_face_recognition.face_distance.side_effect = [
            [0.3],  # Match
            [0.9],  # No match
            [0.4],  # Match
        ]

        service = FaceRecognitionService()
        result = service.find_matching_photos(query_embedding, photo_embeddings, tolerance=0.6)

        assert result == [0, 2]  # Índices das fotos que correspondem
