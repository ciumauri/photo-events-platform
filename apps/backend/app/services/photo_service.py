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

        # Variável para armazenar conteúdo processado (original por padrão)
        processed_file_content = file_content
        ai_processed_successfully = False  # Flag para indicar se realmente processou com IA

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
                logger.info(f"🔍 Buscando API Key do usuário (photographer_id={photographer_id})")
                if photographer_id:
                    from app.models.user import User
                    user = self.db.query(User).filter(User.id == photographer_id).first()
                    if user:
                        logger.info(f"👤 Usuário encontrado: {user.email}")
                        if user.gemini_api_key_encrypted:
                            logger.info(f"🔑 API Key criptografada encontrada no banco!")
                            from app.services.encryption_service import decrypt_api_key
                            try:
                                user_api_key = decrypt_api_key(user.gemini_api_key_encrypted)
                                if user_api_key and user_api_key.strip():
                                    logger.info(f"✅ API Key do usuário decriptografada com sucesso (BYOK)! Tamanho: {len(user_api_key)} caracteres")
                                else:
                                    logger.warning(f"⚠️ API Key decriptografada está vazia")
                            except Exception as e:
                                logger.error(f"❌ Erro ao decriptografar API Key: {str(e)}")
                        else:
                            logger.warning(f"⚠️ Usuário não tem API Key cadastrada (gemini_api_key_encrypted é None)")
                    else:
                        logger.warning(f"⚠️ Usuário não encontrado com photographer_id={photographer_id}")
                else:
                    logger.warning(f"⚠️ photographer_id não fornecido")
                
                # Verificar se há autenticação disponível antes de tentar processar
                from app.core.config import settings
                # Verificar se há API Key válida (não vazia)
                has_auth = (user_api_key and user_api_key.strip()) or (settings.google_gemini_api_key and settings.google_gemini_api_key.strip())
                
                if not has_auth:
                    logger.warning(
                        "⚠️ Tratamento com IA solicitado, mas nenhuma autenticação disponível. "
                        "Continuando upload sem processamento de IA. "
                        "Configure GOOGLE_GEMINI_API_KEY ou cadastre sua API Key em /api/auth/gemini-api-key"
                    )
                    # Não bloquear o upload, apenas continuar sem IA
                    processed_file_content = file_content
                    ai_processed_successfully = False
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
                            error_msg = "Cliente Nano Banana criado sem autenticação. Configure uma API Key."
                            logger.error(f"❌ {error_msg}")
                            raise ValueError(error_msg)
                        else:
                            result = client.edit_image(
                                tmp_path,
                                prompt="Melhore a iluminação, cores e contraste da imagem"
                            )
                            
                            logger.info(f"Resultado Nano Banana: {result}")
                            
                            if not result.get("success"):
                                error_msg = result.get('error', 'Erro desconhecido')
                                logger.error(f"❌ Nano Banana falhou: {error_msg}")
                                
                                # Se o erro for sobre modelo não disponível, não bloquear o upload
                                # Apenas avisar que a IA não está disponível
                                if "Nenhum modelo Imagen disponível" in error_msg or "modelo" in error_msg.lower():
                                    logger.warning("⚠️ Modelo Imagen não disponível - continuando upload sem processamento de IA")
                                    # Continuar sem processar com IA
                                    processed_file_content = file_content
                                    ai_processed_successfully = False
                                else:
                                    # Outros erros bloqueiam o upload quando IA é obrigatória
                                    raise ValueError(f"Falha no processamento com IA: {error_msg}")
                            else:
                                logger.info(f"✅ Nano Banana processou com sucesso!")
                                # Usar imagem processada
                                processed_image_path = result.get("edited_image_url")
                                if processed_image_path and os.path.exists(processed_image_path):
                                    with open(processed_image_path, 'rb') as f:
                                        processed_file_content = f.read()
                                    logger.info(f"✅ Usando imagem processada pelo Nano Banana")
                                    ai_processed_successfully = True  # Marcar como realmente processado
                                else:
                                    error_msg = "Imagem processada pelo Nano Banana não foi encontrada após processamento"
                                    logger.error(f"❌ {error_msg}")
                                    raise ValueError(error_msg)
                    except ValueError as ve:
                        # Se for erro de modelo não disponível, não bloquear
                        error_msg = str(ve)
                        if "Nenhum modelo Imagen disponível" in error_msg or "modelo" in error_msg.lower():
                            logger.warning("⚠️ Modelo Imagen não disponível - continuando upload sem processamento de IA")
                            processed_file_content = file_content
                            ai_processed_successfully = False
                        else:
                            # Outros ValueError podem bloquear se necessário
                            logger.error(f"❌ Erro no processamento com IA: {error_msg}")
                            # Por enquanto, não bloquear - apenas continuar sem IA
                            processed_file_content = file_content
                            ai_processed_successfully = False
                    except Exception as e:
                        # Qualquer outro erro - não bloquear upload, apenas continuar sem IA
                        error_msg = f"Erro inesperado no processamento com IA: {str(e)}"
                        logger.error(f"❌ {error_msg}")
                        logger.warning("⚠️ Continuando upload sem processamento de IA devido ao erro")
                        processed_file_content = file_content
                        ai_processed_successfully = False
            
            finally:
                # Limpar arquivos temporários
                try:
                    if 'tmp_path' in locals():
                        os.unlink(tmp_path)
                    # Limpar imagem processada se existir
                    if 'processed_image_path' in locals() and processed_image_path and processed_image_path != tmp_path:
                        try:
                            os.unlink(processed_image_path)
                        except:
                            pass
                except:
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
