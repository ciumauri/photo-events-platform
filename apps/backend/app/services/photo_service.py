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
        google_access_token: Optional[str] = None,
    ) -> Photo:
        """
        Faz upload de uma foto para o álbum

        Args:
            album_id: ID do álbum
            file_content: Conteúdo do arquivo em bytes
            filename: Nome do arquivo
            photographer_id: ID do fotógrafo (para validação)
            treat_with_ai: Se True, processa com Nano Banana antes de salvar
            google_access_token: Token OAuth do Google do usuário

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

        # Se precisa processar com IA, fazer isso ANTES de salvar no S3
        if treat_with_ai:
            from app.core.nano_banana_client import NanoBananaClient
            import tempfile
            import os
            
            logger.info(f"🔥 TRATANDO COM IA!")
            logger.info(f"google_access_token recebido: {google_access_token[:30] if google_access_token else 'NONE'}...")
            logger.info(f"Token é None? {google_access_token is None}")
            logger.info(f"Token é string vazia? {google_access_token == ''}")
            
            # Salvar arquivo temporário
            with tempfile.NamedTemporaryFile(delete=False, suffix=".jpg") as tmp:
                tmp.write(file_content)
                tmp_path = tmp.name
            
            try:
                logger.info(f"🎬 Processando com Nano Banana: {tmp_path}")
                
                # Tentar processar com Nano Banana usando token do usuário
                client = NanoBananaClient(google_access_token=google_access_token)
                result = client.edit_image(tmp_path)
                
                logger.info(f"Resultado Nano Banana: {result}")
                
                if not result.get("success"):
                    error_msg = result.get("error", "Erro desconhecido")
                    logger.error(f"❌ Nano Banana falhou: {error_msg}")
                    raise ValueError(f"Nano Banana error: {error_msg}")
                
                logger.info(f"✅ Nano Banana processou com sucesso!")
                # Sucesso! Arquivo foi processado
            
            finally:
                # Limpar arquivo temporário
                try:
                    os.unlink(tmp_path)
                except:
                    pass

        # Fazer upload da foto original (privada)
        original_file = BytesIO(file_content)
        original_path = self.storage.upload_photo(
            album_id=album_id,
            album_name=album.name,
            photo_id=photo_id,
            file_content=original_file,
            filename=filename,
            is_watermark=False,
        )

        # Aplicar marca d'água pesada na imagem (para preview)
        watermarked_content = self.watermark_service.apply_watermark(file_content)
        watermark_file = BytesIO(watermarked_content)
        watermark_path = self.storage.upload_photo(
            album_id=album_id,
            album_name=album.name,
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
            ai_processed=treat_with_ai,  # Se foi processado com IA, marcar como processado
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
