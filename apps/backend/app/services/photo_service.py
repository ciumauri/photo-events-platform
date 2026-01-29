from sqlalchemy.orm import Session
from uuid import UUID
from io import BytesIO
import uuid

from app.repositories.photo_repository import PhotoRepository
from app.repositories.event_repository import EventRepository
from app.services.storage_service import StorageService
from app.services.watermark_service import WatermarkService
from app.services.thumbnail_service import ThumbnailService
from app.services.face_recognition_service import FaceRecognitionService
from app.models.photo import Photo


class PhotoService:
    def __init__(self, db: Session):
        self.repository = PhotoRepository(db)
        self.event_repository = EventRepository(db)
        self.storage = StorageService()
        self.watermark_service = WatermarkService()
        self.thumbnail_service = ThumbnailService()
        self.face_recognition_service = FaceRecognitionService()

    def upload_photo(
        self,
        event_id: UUID,
        file_content: bytes,
        filename: str,
        photographer_id: UUID,
    ) -> Photo:
        """
        Faz upload de uma foto para o evento

        Args:
            event_id: ID do evento
            file_content: Conteúdo do arquivo em bytes
            filename: Nome do arquivo
            photographer_id: ID do fotógrafo (para validação)

        Returns:
            Foto criada
        """
        # Verificar se evento existe e pertence ao fotógrafo
        event = self.event_repository.get_by_id(event_id)
        if not event:
            raise ValueError("Evento não encontrado")

        if event.photographer_id != photographer_id:
            raise ValueError("Evento não pertence ao fotógrafo")

        # Criar ID da foto
        photo_id = uuid.uuid4()

        # Fazer upload da foto original (privada)
        original_file = BytesIO(file_content)
        original_path = self.storage.upload_photo(
            event_id=event_id,
            event_name=event.name,
            photo_id=photo_id,
            file_content=original_file,
            filename=filename,
            is_watermark=False,
        )

        # Aplicar marca d'água pesada na imagem (para preview)
        watermarked_content = self.watermark_service.apply_watermark(file_content)
        watermark_file = BytesIO(watermarked_content)
        watermark_path = self.storage.upload_photo(
            event_id=event_id,
            event_name=event.name,
            photo_id=photo_id,
            file_content=watermark_file,
            filename=filename,
            is_watermark=True,
        )

        # Gerar miniatura degradada com watermark leve (para grid)
        thumbnail_content = self.thumbnail_service.generate_thumbnail(
            file_content, max_size=800, quality=60
        )
        thumbnail_file = BytesIO(thumbnail_content)
        thumbnail_path = self.storage.upload_photo(
            event_id=event_id,
            event_name=event.name,
            photo_id=photo_id,
            file_content=thumbnail_file,
            filename=filename,
            is_watermark=False,
            is_thumbnail=True,
        )

        # Extrair embedding facial da foto original
        # Isso permite busca por reconhecimento facial depois
        face_embedding = None
        try:
            face_embedding = self.face_recognition_service.extract_face_embedding(file_content)
        except Exception as e:
            # Se falhar, continuar sem embedding (foto pode não ter faces)
            print(f"AVISO: Não foi possível extrair embedding facial: {str(e)}")

        # Criar registro da foto no banco
        photo = Photo(
            id=photo_id,
            event_id=event_id,
            original_path=original_path,
            watermark_path=watermark_path,
            thumbnail_path=thumbnail_path,
            face_embedding=face_embedding,
        )

        created_photo = self.repository.create(photo)

        # Garantir que relacionamentos não sejam carregados acidentalmente
        # Isso evita recursão infinita na serialização Pydantic
        return created_photo

    def get_photo(self, photo_id: UUID) -> Photo | None:
        """Obtém uma foto por ID"""
        return self.repository.get_by_id(photo_id)

    def list_photos_by_event(self, event_id: UUID) -> list[Photo]:
        """Lista todas as fotos de um evento"""
        return self.repository.get_by_event(event_id)

    def delete_photo(self, photo_id: UUID, photographer_id: UUID) -> bool:
        """
        Deleta uma foto

        Args:
            photo_id: ID da foto
            photographer_id: ID do fotógrafo (para validação)

        Returns:
            True se deletado com sucesso
        """
        photo = self.repository.get_by_id(photo_id)
        if not photo:
            return False

        # Verificar se evento pertence ao fotógrafo
        event = self.event_repository.get_by_id(photo.event_id)
        if not event or event.photographer_id != photographer_id:
            raise ValueError("Foto não pertence ao fotógrafo")

        # Deletar do storage
        self.storage.delete_photo(photo.original_path)
        self.storage.delete_photo(photo.watermark_path)
        if photo.thumbnail_path:
            self.storage.delete_photo(photo.thumbnail_path)

        # Deletar do banco
        self.repository.delete(photo)
        return True
