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
    ) -> Photo:
        """
        Faz upload de uma foto para o álbum

        Args:
            album_id: ID do álbum
            file_content: Conteúdo do arquivo em bytes
            filename: Nome do arquivo
            photographer_id: ID do fotógrafo (para validação)
            treat_with_ai: Se True, processa com Nano Banana antes de salvar
            (usa API Key do usuário se disponível - BYOK, senão usa API Key do sistema)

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
            logger.info(f"Usando BYOK (API Key do usuário) ou API Key do sistema")
            
            # Salvar arquivo temporário
            with tempfile.NamedTemporaryFile(delete=False, suffix=".jpg") as tmp:
                tmp.write(file_content)
                tmp_path = tmp.name
            
            try:
                logger.info(f"🎬 Processando com Nano Banana: {tmp_path}")
                
                # Buscar API Key do usuário (BYOK) se disponível
                user_api_key = None
                if photographer_id:
                    from app.models.user import User
                    user = self.db.query(User).filter(User.id == photographer_id).first()
                    if user and user.gemini_api_key_encrypted:
                        from app.services.encryption_service import decrypt_api_key
                        user_api_key = decrypt_api_key(user.gemini_api_key_encrypted)
                        logger.info(f"✅ API Key do usuário encontrada (BYOK)!")
                
                # Verificar se há autenticação disponível antes de tentar processar
                from app.core.config import settings
                # Verificar se há API Key válida (não vazia)
                has_auth = (user_api_key and user_api_key.strip()) or (settings.google_gemini_api_key and settings.google_gemini_api_key.strip())
                
                if not has_auth:
                    logger.warning(
                        "⚠️ Nenhuma autenticação disponível para Nano Banana. "
                        "Upload continuará sem processamento com IA. "
                        "Configure GOOGLE_GEMINI_API_KEY ou use BYOK em /api/auth/gemini-api-key"
                    )
                    # Continuar upload normalmente sem processar com IA
                else:
                    # Processar com Nano Banana
                    # Prioridade: 1) API Key do usuário (BYOK), 2) API Key do sistema
                    # OAuth foi removido porque requer escopos invasivos do Google Cloud Platform
                    try:
                        client = NanoBananaClient(
                            user_api_key=user_api_key
                        )
                        
                        # Verificar se cliente tem autenticação
                        if not getattr(client, 'has_auth', True):
                            logger.warning("⚠️ Cliente Nano Banana criado sem autenticação. Upload continuará sem IA.")
                        else:
                            result = client.edit_image(
                                tmp_path,
                                prompt="Converta a imagem para preto e branco (grayscale), mantendo boa qualidade e contraste"
                            )
                            
                            logger.info(f"Resultado Nano Banana: {result}")
                            
                            if not result.get("success"):
                                error_msg = result.get("error", "Erro desconhecido")
                                logger.error(f"❌ Nano Banana falhou: {error_msg}")
                                # Não falhar o upload, apenas avisar
                                logger.warning(f"⚠️ Upload continuará sem processamento com IA devido ao erro: {error_msg}")
                            else:
                                logger.info(f"✅ Nano Banana processou com sucesso!")
                                # Sucesso! Arquivo foi processado
                    except ValueError as e:
                        # Se não houver autenticação, apenas avisar e continuar
                        logger.warning(f"⚠️ {str(e)}. Upload continuará sem processamento com IA.")
                    except Exception as e:
                        # Qualquer outro erro também não deve falhar o upload
                        logger.error(f"❌ Erro inesperado no Nano Banana: {str(e)}")
                        logger.warning(f"⚠️ Upload continuará sem processamento com IA.")
            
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
