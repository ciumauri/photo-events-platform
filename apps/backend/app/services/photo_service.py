from sqlalchemy.orm import Session
from uuid import UUID
from io import BytesIO
from typing import Optional
import uuid

from app.repositories.photo_repository import PhotoRepository
from app.repositories.album_repository import AlbumRepository
from app.services.storage_service import StorageService
from app.services.watermark_service import WatermarkService
from app.services.thumbnail_service import ThumbnailService
try:
    from app.services.face_recognition_service import FaceRecognitionService
except ImportError:
    # face_recognition não está instalado - definir classe dummy
    FaceRecognitionService = None
from app.models.photo import Photo


class PhotoService:
    def __init__(self, db: Session):
        self.db = db
        self.repository = PhotoRepository(db)
        self.album_repository = AlbumRepository(db)
        self.storage = StorageService()
        self.watermark_service = WatermarkService()
        self.thumbnail_service = ThumbnailService()
        self.face_recognition_service = FaceRecognitionService() if FaceRecognitionService is not None else None

    def upload_photo(
        self,
        album_id: UUID,
        file_content: bytes,
        filename: str,
        photographer_id: UUID,
        treat_with_ai: bool = False,
        ai_style: str = "enhance",
    ) -> Photo:
        """
        Faz upload de uma foto para o álbum

        Args:
            album_id: ID do álbum
            file_content: Conteúdo do arquivo em bytes
            filename: Nome do arquivo
            photographer_id: ID do fotógrafo (para validação)
            treat_with_ai: Se True, processa com IA antes de salvar
            ai_style: Estilo do tratamento - "enhance" (padrão), "grayscale" (P&B), "sepia"

        Returns:
            Foto criada
        """
        import logging
        logger = logging.getLogger(__name__)
        
        # Verificar se evento existe e pertence ao fotógrafo
        album = self.album_repository.get_by_id(album_id)
        if not album:
            raise ValueError("Álbum não encontrado")

        if album.photographer_id != photographer_id:
            raise ValueError("Álbum não pertence ao fotógrafo")

        # Criar ID da foto
        photo_id = uuid.uuid4()

        # Variável para armazenar conteúdo processado (original por padrão)
        processed_file_content = file_content
        ai_processed_successfully = False  # Flag para indicar se realmente processou com IA

        # Processamento com IA: Hugging Face (super-res) ou Pillow local — substitui Gemini
        if treat_with_ai:
            import os
            import tempfile
            from app.core.config import settings
            from app.core.huggingface_client import HuggingFaceImageClient

            logger.info("🔥 Tratando com IA (Hugging Face ou Pillow)")
            with tempfile.NamedTemporaryFile(delete=False, suffix=".jpg") as tmp:
                tmp.write(file_content)
                tmp_path = tmp.name
            processed_image_path = None
            try:
                from app.core.huggingface_client import VALID_STYLES
                style = (ai_style or "enhance").lower().strip()
                if style not in VALID_STYLES:
                    style = "enhance"
                client = HuggingFaceImageClient(api_token=settings.huggingface_token)
                result = client.edit_image(
                    tmp_path,
                    prompt="Improve lighting, colors and contrast",
                    style=style,
                )
                if not result.get("success"):
                    error_msg = result.get("error", "Erro ao processar imagem")
                    raise ValueError(f"Falha no processamento com IA: {error_msg}")
                processed_image_path = result.get("edited_image_url")
                if not processed_image_path or not os.path.exists(processed_image_path):
                    raise ValueError("Imagem processada não encontrada")
                with open(processed_image_path, "rb") as f:
                    processed_file_content = f.read()
                ai_processed_successfully = True
            finally:
                try:
                    if os.path.exists(tmp_path):
                        os.unlink(tmp_path)
                    if processed_image_path and processed_image_path != tmp_path and os.path.exists(processed_image_path):
                        try:
                            os.unlink(processed_image_path)
                        except Exception:
                            pass
                except Exception:
                    pass

        # Fazer upload da foto (original ou processada com IA)
        original_file = BytesIO(processed_file_content)
        original_path = self.storage.upload_photo(
            album_id=album_id,
            album_name=album.name,
            photo_id=photo_id,
            file_content=original_file,
            filename=filename,
            is_watermark=False,
        )

        # Aplicar marca d'água na imagem (para preview; usar a que foi enviada)
        watermarked_content = self.watermark_service.apply_watermark(processed_file_content)
        watermark_file = BytesIO(watermarked_content)
        watermark_path = self.storage.upload_photo(
            album_id=album_id,
            album_name=album.name,
            photo_id=photo_id,
            file_content=watermark_file,
            filename=filename,
            is_watermark=True,
        )

        # Gerar miniatura a partir da imagem final (original ou processada com IA)
        thumbnail_content = self.thumbnail_service.generate_thumbnail(
            processed_file_content, max_size=800, quality=60
        )
        thumbnail_file = BytesIO(thumbnail_content)
        thumbnail_path = self.storage.upload_photo(
            album_id=album_id,
            album_name=album.name,
            photo_id=photo_id,
            file_content=thumbnail_file,
            filename=filename,
            is_watermark=False,
            is_thumbnail=True,
        )

        # Extrair embedding facial da foto original
        # Isso permite busca por reconhecimento facial depois
        face_embedding = None
        if self.face_recognition_service:
            try:
                face_embedding = self.face_recognition_service.extract_face_embedding(file_content)
            except Exception as e:
                # Se falhar, continuar sem embedding (foto pode não ter faces)
                logger.warning(f"AVISO: Não foi possível extrair embedding facial: {str(e)}")

        # Criar registro da foto no banco
        photo = Photo(
            id=photo_id,
            album_id=album_id,
            original_path=original_path,
            watermark_path=watermark_path,
            thumbnail_path=thumbnail_path,
            face_embedding=face_embedding,
            treat_with_ai=treat_with_ai,
            ai_processed=ai_processed_successfully,  # Só marca como processado se realmente processou com sucesso
        )

        created_photo = self.repository.create(photo)

        # Garantir que relacionamentos não sejam carregados acidentalmente
        # Isso evita recursão infinita na serialização Pydantic
        return created_photo

    def get_photo(self, photo_id: UUID) -> Photo | None:
        """Obtém uma foto por ID"""
        return self.repository.get_by_id(photo_id)

    def list_photos_by_album(self, album_id: UUID) -> list[Photo]:
        """Lista todas as fotos de um álbum"""
        return self.repository.get_by_album(album_id)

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

        # Verificar se álbum pertence ao fotógrafo
        album = self.album_repository.get_by_id(photo.album_id)
        if not album or album.photographer_id != photographer_id:
            raise ValueError("Foto não pertence ao fotógrafo")

        # Deletar do storage
        self.storage.delete_photo(photo.original_path)
        self.storage.delete_photo(photo.watermark_path)
        if photo.thumbnail_path:
            self.storage.delete_photo(photo.thumbnail_path)

        # Deletar do banco
        self.repository.delete(photo)
        return True
