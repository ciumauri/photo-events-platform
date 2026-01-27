"""
Serviço de reconhecimento facial
Usa face_recognition para extrair embeddings e fazer busca
"""

import face_recognition
import numpy as np
from PIL import Image
from io import BytesIO
from typing import Optional, List
import pickle


class FaceRecognitionService:
    """Serviço para reconhecimento facial"""

    def extract_face_embedding(self, image_bytes: bytes) -> Optional[bytes]:
        """
        Extrai embedding facial de uma imagem
        
        Args:
            image_bytes: Conteúdo da imagem em bytes
            
        Returns:
            Embedding serializado em bytes (pickle) ou None se nenhuma face for encontrada
        """
        try:
            # Carregar imagem
            image = face_recognition.load_image_file(BytesIO(image_bytes))
            
            # Detectar faces e extrair embeddings
            # model='large' para melhor precisão (128 dimensões)
            face_encodings = face_recognition.face_encodings(image, model='large')
            
            if not face_encodings:
                # Nenhuma face encontrada
                return None
            
            # Usar a primeira face encontrada (maior ou mais central)
            # Se houver múltiplas faces, podemos melhorar isso depois
            face_encoding = face_encodings[0]
            
            # Serializar embedding como bytes (numpy array -> bytes)
            # Usar pickle para serializar o numpy array
            embedding_bytes = pickle.dumps(face_encoding)
            
            return embedding_bytes
            
        except Exception as e:
            print(f"Erro ao extrair embedding facial: {str(e)}")
            return None

    def extract_multiple_face_embeddings(self, image_bytes: bytes) -> List[bytes]:
        """
        Extrai embeddings de todas as faces encontradas na imagem
        
        Args:
            image_bytes: Conteúdo da imagem em bytes
            
        Returns:
            Lista de embeddings serializados em bytes
        """
        try:
            image = face_recognition.load_image_file(BytesIO(image_bytes))
            face_encodings = face_recognition.face_encodings(image, model='large')
            
            embeddings = []
            for encoding in face_encodings:
                embedding_bytes = pickle.dumps(encoding)
                embeddings.append(embedding_bytes)
            
            return embeddings
            
        except Exception as e:
            print(f"Erro ao extrair embeddings faciais: {str(e)}")
            return []

    def compare_faces(
        self, 
        query_embedding: bytes, 
        photo_embeddings: List[bytes], 
        tolerance: float = 0.6
    ) -> List[bool]:
        """
        Compara um embedding de busca com uma lista de embeddings de fotos
        
        Args:
            query_embedding: Embedding da foto de busca (selfie)
            photo_embeddings: Lista de embeddings das fotos do evento
            tolerance: Tolerância para match (padrão 0.6, menor = mais estrito)
            
        Returns:
            Lista de booleanos indicando quais fotos têm match
        """
        if not query_embedding or not photo_embeddings:
            return [False] * len(photo_embeddings)
        
        try:
            # Deserializar embedding de busca
            query_encoding = pickle.loads(query_embedding)
            
            results = []
            for photo_embedding in photo_embeddings:
                try:
                    # Deserializar embedding da foto
                    photo_encoding = pickle.loads(photo_embedding)
                    
                    # Comparar faces
                    # compare_faces retorna uma lista de booleanos
                    # Como estamos comparando uma face com uma face, pegamos o primeiro resultado
                    distance = face_recognition.face_distance([query_encoding], photo_encoding)[0]
                    is_match = distance <= tolerance
                    
                    results.append(is_match)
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
        tolerance: float = 0.6
    ) -> List[int]:
        """
        Encontra índices das fotos que correspondem ao embedding de busca
        
        Args:
            query_embedding: Embedding da foto de busca
            photo_embeddings: Lista de embeddings das fotos
            tolerance: Tolerância para match
            
        Returns:
            Lista de índices das fotos que correspondem
        """
        matches = self.compare_faces(query_embedding, photo_embeddings, tolerance)
        return [i for i, match in enumerate(matches) if match]
