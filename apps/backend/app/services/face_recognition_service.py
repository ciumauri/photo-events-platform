"""
Serviço de reconhecimento facial
Usa face_recognition para extrair embeddings e fazer busca
"""

import face_recognition
import numpy as np
from io import BytesIO
from typing import Optional, List
import pickle

_MAX_FACE_IMAGE_EDGE = 1600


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

    def extract_face_encodings(self, image_bytes: bytes) -> List[np.ndarray]:
        """Extrai embeddings de todas as faces detectadas na imagem."""
        try:
            image = self._prepare_image(image_bytes)
            return list(face_recognition.face_encodings(image, model="large"))
        except Exception as e:
            print(f"Erro ao extrair embeddings faciais: {str(e)}")
            return []

    def extract_face_embedding(self, image_bytes: bytes) -> Optional[bytes]:
        """
        Extrai embedding facial de uma imagem (selfie de busca — primeira face).
        """
        encodings = self.extract_face_encodings(image_bytes)
        if not encodings:
            return None
        return pickle.dumps(encodings[0])

    def serialize_photo_face_embeddings(self, image_bytes: bytes) -> Optional[bytes]:
        """
        Serializa todas as faces de uma foto do álbum para comparação posterior.
        Formato: pickle de np.ndarray (1 face) ou pickle de list[np.ndarray] (várias).
        """
        encodings = self.extract_face_encodings(image_bytes)
        if not encodings:
            return None
        if len(encodings) == 1:
            return pickle.dumps(encodings[0])
        return pickle.dumps(encodings)

    def extract_multiple_face_embeddings(self, image_bytes: bytes) -> List[bytes]:
        """
        Extrai embeddings de todas as faces encontradas na imagem
        """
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

    def compare_faces(
        self,
        query_embedding: bytes,
        photo_embeddings: List[bytes],
        tolerance: float = 0.6,
    ) -> List[bool]:
        """
        Compara um embedding de busca com uma lista de embeddings de fotos.
        Match quando qualquer face da foto corresponde à selfie.
        """
        if not query_embedding or not photo_embeddings:
            return [False] * len(photo_embeddings)

        try:
            query_encoding = pickle.loads(query_embedding)
            results = []
            for photo_embedding in photo_embeddings:
                try:
                    matched = False
                    for photo_encoding in self._photo_encodings(photo_embedding):
                        distance = face_recognition.face_distance(
                            [query_encoding], photo_encoding
                        )[0]
                        if distance <= tolerance:
                            matched = True
                            break
                    results.append(matched)
                except Exception as e:
                    print(f"Erro ao comparar embedding: {str(e)}")
                    results.append(False)
            return results
        except Exception as e:
            print(f"Erro ao comparar faces: {str(e)}")
            return [False] * len(photo_embeddings)

    def find_matching_photos(
        self,
        query_embedding: bytes,
        photo_embeddings: List[bytes],
        tolerance: float = 0.6,
    ) -> List[int]:
        matches = self.compare_faces(query_embedding, photo_embeddings, tolerance)
        return [i for i, match in enumerate(matches) if match]
