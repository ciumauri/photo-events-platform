"""
Serviço de reconhecimento facial
Usa face_recognition para extrair embeddings e fazer busca
"""

import logging
import pickle
from io import BytesIO
from typing import List, Optional, Tuple

import face_recognition
import numpy as np

logger = logging.getLogger(__name__)

_MAX_FACE_IMAGE_EDGE = 1920
_FACE_UPSAMPLE = 2
_QUERY_JITTERS = 2
_PHOTO_JITTERS = 1


class FaceRecognitionService:
    """Serviço para reconhecimento facial"""

    def _prepare_image(self, image_bytes: bytes) -> np.ndarray:
        image = face_recognition.load_image_file(BytesIO(image_bytes))
        height, width = image.shape[:2]
        if max(height, width) <= _MAX_FACE_IMAGE_EDGE:
            return image
        scale = _MAX_FACE_IMAGE_EDGE / max(height, width)
        new_size = (int(width * scale), int(height * scale))
        from PIL import Image

        pil = Image.fromarray(image)
        pil = pil.resize(new_size, Image.Resampling.LANCZOS)
        return np.array(pil)

    def extract_face_encodings(
        self, image_bytes: bytes, *, num_jitters: int = _PHOTO_JITTERS
    ) -> List[np.ndarray]:
        """Extrai embeddings de todas as faces detectadas na imagem."""
        try:
            image = self._prepare_image(image_bytes)
            locations = face_recognition.face_locations(
                image, number_of_times_to_upsample=_FACE_UPSAMPLE
            )
            if not locations:
                return []
            return list(
                face_recognition.face_encodings(
                    image,
                    known_face_locations=locations,
                    model="large",
                    num_jitters=num_jitters,
                )
            )
        except Exception as e:
            logger.warning("Erro ao extrair embeddings faciais: %s", e)
            return []

    def extract_face_embedding(self, image_bytes: bytes) -> Optional[bytes]:
        """Extrai embedding da selfie (primeira face, com mais jitters)."""
        encodings = self.extract_face_encodings(
            image_bytes, num_jitters=_QUERY_JITTERS
        )
        if not encodings:
            return None
        return pickle.dumps(encodings[0])

    def serialize_photo_face_embeddings(self, image_bytes: bytes) -> Optional[bytes]:
        """
        Serializa todas as faces de uma foto do álbum.
        Formato: pickle de np.ndarray (1 face) ou pickle de list[np.ndarray].
        """
        encodings = self.extract_face_encodings(image_bytes)
        if not encodings:
            return None
        if len(encodings) == 1:
            return pickle.dumps(encodings[0])
        return pickle.dumps(encodings)

    def extract_multiple_face_embeddings(self, image_bytes: bytes) -> List[bytes]:
        return [
            pickle.dumps(encoding)
            for encoding in self.extract_face_encodings(image_bytes)
        ]

    @staticmethod
    def _photo_encodings(photo_embedding: bytes) -> List[np.ndarray]:
        data = pickle.loads(photo_embedding)
        if isinstance(data, np.ndarray):
            return [data]
        return list(data)

    @staticmethod
    def confidence_from_distance(distance: float) -> float:
        """Converte distância (0=idêntico) em confiança 0–100."""
        return round(max(0.0, min(100.0, (1.0 - float(distance)) * 100.0)), 1)

    def compare_faces_scored(
        self,
        query_embedding: bytes,
        photo_embeddings: List[bytes],
        tolerance: float = 0.55,
    ) -> List[Tuple[bool, float, float]]:
        """
        Compara selfie com embeddings das fotos.
        Retorna (match, melhor_distância, confiança) por foto.
        """
        if not query_embedding or not photo_embeddings:
            return [(False, 1.0, 0.0)] * len(photo_embeddings)

        try:
            query_encoding = pickle.loads(query_embedding)
            results: List[Tuple[bool, float, float]] = []
            for photo_embedding in photo_embeddings:
                try:
                    best_distance = 1.0
                    for photo_encoding in self._photo_encodings(photo_embedding):
                        distance = float(
                            face_recognition.face_distance(
                                [query_encoding], photo_encoding
                            )[0]
                        )
                        best_distance = min(best_distance, distance)
                    confidence = self.confidence_from_distance(best_distance)
                    results.append((best_distance <= tolerance, best_distance, confidence))
                except Exception as e:
                    logger.warning("Erro ao comparar embedding: %s", e)
                    results.append((False, 1.0, 0.0))
            return results
        except Exception as e:
            logger.warning("Erro ao comparar faces: %s", e)
            return [(False, 1.0, 0.0)] * len(photo_embeddings)

    def compare_faces(
        self,
        query_embedding: bytes,
        photo_embeddings: List[bytes],
        tolerance: float = 0.55,
    ) -> List[bool]:
        return [m[0] for m in self.compare_faces_scored(query_embedding, photo_embeddings, tolerance)]

    def find_matching_photos(
        self,
        query_embedding: bytes,
        photo_embeddings: List[bytes],
        tolerance: float = 0.55,
    ) -> List[int]:
        matches = self.compare_faces(query_embedding, photo_embeddings, tolerance)
        return [i for i, match in enumerate(matches) if match]
