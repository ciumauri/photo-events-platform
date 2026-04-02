from io import BytesIO
import logging
import os
import tempfile
import uuid
from uuid import UUID

from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.photo import Photo, PhotoProcessingStatus
from app.repositories.photo_repository import PhotoRepository
from app.repositories.album_repository import AlbumRepository
from app.services.storage_service import StorageService
from app.services.watermark_service import WatermarkService
from app.services.thumbnail_service import ThumbnailService

try:
    from app.services.face_recognition_service import FaceRecognitionService
except ImportError:
    FaceRecognitionService = None

logger = logging.getLogger(__name__)


class PhotoService:
    def __init__(self, db: Session):
        self.db = db
        self.repository = PhotoRepository(db)
        self.album_repository = AlbumRepository(db)
        self.storage = StorageService()
        self.watermark_service = WatermarkService()
        self.thumbnail_service = ThumbnailService()
        self.face_recognition_service = FaceRecognitionService() if FaceRecognitionService is not None else None

    def _validate_album(self, album_id: UUID, photographer_id: UUID):
        album = self.album_repository.get_by_id(album_id)
        if not album:
            raise ValueError("Álbum não encontrado")
        if album.photographer_id != photographer_id:
            raise ValueError("Álbum não pertence ao fotógrafo")
        return album

    def _ensure_album_accepts_direct_photos(self, album) -> None:
        """Álbuns-pasta (permitem pastas internas e são raiz) não recebem fotos — só as pastas."""
        if getattr(album, "allows_subalbums", False) and album.parent_album_id is None:
            raise ValueError(
                "Este álbum só organiza pastas. Adicione fotos dentro de uma pasta (sessão/data)."
            )

    def _apply_ai_if_requested(
        self, file_content: bytes, treat_with_ai: bool, ai_style: str
    ) -> tuple[bytes, bool]:
        """Retorna (bytes para gravar como original, ai_ok)."""
        processed_file_content = file_content
        ai_processed_successfully = False
        if not treat_with_ai:
            return processed_file_content, ai_processed_successfully

        from app.core.huggingface_client import HuggingFaceImageClient, VALID_STYLES

        logger.info("Tratando com IA (Hugging Face ou Pillow)")
        with tempfile.NamedTemporaryFile(delete=False, suffix=".jpg") as tmp:
            tmp.write(file_content)
            tmp_path = tmp.name
        processed_image_path = None
        try:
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
                    except OSError:
                        pass
            except OSError:
                pass
        return processed_file_content, ai_processed_successfully

    def _upload_derivatives(
        self,
        album,
        photo_id: UUID,
        processed_file_content: bytes,
        filename: str,
    ) -> tuple[str, str, str]:
        original_file = BytesIO(processed_file_content)
        original_path = self.storage.upload_photo(
            album_id=album.id,
            album_name=album.name,
            photo_id=photo_id,
            file_content=original_file,
            filename=filename,
            is_watermark=False,
        )
        # Miniatura primeiro (rápida): grelha do site usa isto; qualidade só para demo.
        thumbnail_content = self.thumbnail_service.generate_thumbnail(
            processed_file_content, max_size=480, quality=48
        )
        thumbnail_file = BytesIO(thumbnail_content)
        thumbnail_path = self.storage.upload_photo(
            album_id=album.id,
            album_name=album.name,
            photo_id=photo_id,
            file_content=thumbnail_file,
            filename=filename,
            is_watermark=False,
            is_thumbnail=True,
        )
        watermarked_content = self.watermark_service.apply_watermark(processed_file_content)
        watermark_file = BytesIO(watermarked_content)
        watermark_path = self.storage.upload_photo(
            album_id=album.id,
            album_name=album.name,
            photo_id=photo_id,
            file_content=watermark_file,
            filename=filename,
            is_watermark=True,
        )
        return original_path, watermark_path, thumbnail_path

    def _face_embedding_from(self, raw_file_content: bytes):
        if not self.face_recognition_service:
            return None
        try:
            return self.face_recognition_service.extract_face_embedding(raw_file_content)
        except Exception as e:
            logger.warning("Não foi possível extrair embedding facial: %s", e)
            return None

    def _persist_photo_record(
        self,
        album,
        photo_id: UUID,
        raw_file_content: bytes,
        filename: str,
        treat_with_ai: bool,
        ai_style: str,
        existing: Photo | None = None,
    ) -> Photo:
        processed_file_content, ai_ok = self._apply_ai_if_requested(
            raw_file_content, treat_with_ai, ai_style
        )
        original_path, watermark_path, thumbnail_path = self._upload_derivatives(
            album, photo_id, processed_file_content, filename
        )
        face_embedding = self._face_embedding_from(raw_file_content)

        if existing:
            existing.original_path = original_path
            existing.watermark_path = watermark_path
            existing.thumbnail_path = thumbnail_path
            existing.face_embedding = face_embedding
            existing.treat_with_ai = treat_with_ai
            existing.ai_processed = ai_ok
            existing.ai_style = (ai_style or "enhance").lower().strip()[:64] or "enhance"
            existing.processing_status = PhotoProcessingStatus.READY.value
            existing.staging_path = None
            existing.processing_error = None
            return self.repository.save(existing)

        photo = Photo(
            id=photo_id,
            album_id=album.id,
            original_path=original_path,
            watermark_path=watermark_path,
            thumbnail_path=thumbnail_path,
            face_embedding=face_embedding,
            treat_with_ai=treat_with_ai,
            ai_processed=ai_ok,
            ai_style=(ai_style or "enhance").lower().strip()[:64] or "enhance",
            processing_status=PhotoProcessingStatus.READY.value,
        )
        return self.repository.create(photo)

    def upload_photo(
        self,
        album_id: UUID,
        file_content: bytes,
        filename: str,
        photographer_id: UUID,
        treat_with_ai: bool = False,
        ai_style: str = "enhance",
    ) -> Photo:
        album = self._validate_album(album_id, photographer_id)
        self._ensure_album_accepts_direct_photos(album)
        photo_id = uuid.uuid4()
        return self._persist_photo_record(
            album, photo_id, file_content, filename, treat_with_ai, ai_style, existing=None
        )

    def enqueue_upload_photo(
        self,
        album_id: UUID,
        file_content: bytes,
        filename: str,
        photographer_id: UUID,
        treat_with_ai: bool = False,
        ai_style: str = "enhance",
    ) -> tuple[Photo, str]:
        """
        Grava staging no S3, cria foto pending e enfileira processamento.
        Retorna (Photo, celery_task_id).
        """
        if not settings.celery_configured:
            raise RuntimeError("Fila desabilitada: defina CELERY_BROKER_URL")
        album = self._validate_album(album_id, photographer_id)
        self._ensure_album_accepts_direct_photos(album)
        photo_id = uuid.uuid4()
        staging_path = self.storage.upload_staging(photo_id, file_content, filename)
        style = (ai_style or "enhance").lower().strip()[:64] or "enhance"
        photo = Photo(
            id=photo_id,
            album_id=album_id,
            original_path=None,
            watermark_path=None,
            thumbnail_path=None,
            treat_with_ai=treat_with_ai,
            ai_processed=False,
            ai_style=style,
            processing_status=PhotoProcessingStatus.PENDING.value,
            staging_path=staging_path,
            processing_error=None,
        )
        self.repository.create(photo)
        from app.workers.tasks import process_photo_upload

        async_result = process_photo_upload.delay(str(photo_id))
        photo.celery_task_id = async_result.id
        self.repository.save(photo)
        return photo, async_result.id

    def finalize_queued_upload(self, photo_id: UUID) -> None:
        """Executado pelo worker após claim (status processing)."""
        photo = self.repository.get_by_id(photo_id)
        if not photo or photo.processing_status != PhotoProcessingStatus.PROCESSING.value:
            logger.info("finalize_queued_upload: foto %s ignorada (estado inválido)", photo_id)
            return
        if not photo.staging_path:
            raise ValueError("Foto sem staging_path")

        album = self.album_repository.get_by_id(photo.album_id)
        if not album:
            raise ValueError("Álbum não encontrado")
        try:
            self._ensure_album_accepts_direct_photos(album)
        except ValueError as e:
            try:
                self.storage.delete_photo(photo.staging_path)
            except Exception:
                pass
            self.mark_photo_failed(photo_id, str(e))
            return

        raw = self.storage.download_file(photo.staging_path)
        try:
            self.storage.delete_photo(photo.staging_path)
        except Exception as e:
            logger.warning("Não foi possível apagar staging %s: %s", photo.staging_path, e)

        ext = photo.staging_path.rsplit(".", 1)[-1] if "." in photo.staging_path else "jpg"
        filename = f"photo.{ext}"

        processed_file_content, ai_ok = self._apply_ai_if_requested(
            raw,
            photo.treat_with_ai,
            photo.ai_style or "enhance",
        )

        # Fase 1: original + miniatura → commit (URLs aparecem na API antes da marca d'água pesada)
        original_file = BytesIO(processed_file_content)
        original_path = self.storage.upload_photo(
            album_id=album.id,
            album_name=album.name,
            photo_id=photo_id,
            file_content=original_file,
            filename=filename,
            is_watermark=False,
        )
        thumbnail_content = self.thumbnail_service.generate_thumbnail(
            processed_file_content, max_size=480, quality=48
        )
        thumbnail_file = BytesIO(thumbnail_content)
        thumbnail_path = self.storage.upload_photo(
            album_id=album.id,
            album_name=album.name,
            photo_id=photo_id,
            file_content=thumbnail_file,
            filename=filename,
            is_watermark=False,
            is_thumbnail=True,
        )

        style = (photo.ai_style or "enhance").lower().strip()[:64] or "enhance"
        photo.original_path = original_path
        photo.thumbnail_path = thumbnail_path
        photo.ai_processed = ai_ok
        photo.ai_style = style
        photo.staging_path = None
        photo.processing_error = None
        self.repository.save(photo)

        try:
            watermarked_content = self.watermark_service.apply_watermark(processed_file_content)
            watermark_file = BytesIO(watermarked_content)
            watermark_path = self.storage.upload_photo(
                album_id=album.id,
                album_name=album.name,
                photo_id=photo_id,
                file_content=watermark_file,
                filename=filename,
                is_watermark=True,
            )
            face_embedding = self._face_embedding_from(raw)
            photo.watermark_path = watermark_path
            photo.face_embedding = face_embedding
            photo.processing_status = PhotoProcessingStatus.READY.value
            self.repository.save(photo)
        except Exception as e:
            logger.exception("Marca d'água ou embedding falhou para foto %s", photo_id)
            self.mark_photo_failed(photo_id, str(e))

    def mark_photo_failed(self, photo_id: UUID, message: str) -> None:
        photo = self.repository.get_by_id(photo_id)
        if not photo:
            return
        photo.processing_status = PhotoProcessingStatus.FAILED.value
        photo.processing_error = message[:4000] if message else None
        photo.staging_path = None
        self.repository.save(photo)

    def get_photo(self, photo_id: UUID) -> Photo | None:
        return self.repository.get_by_id(photo_id)

    def list_photos_by_album(self, album_id: UUID) -> list[Photo]:
        return self.repository.get_by_album(album_id)

    def delete_photo(self, photo_id: UUID, photographer_id: UUID) -> bool:
        photo = self.repository.get_by_id(photo_id)
        if not photo:
            return False
        album = self.album_repository.get_by_id(photo.album_id)
        if not album or album.photographer_id != photographer_id:
            raise ValueError("Foto não pertence ao fotógrafo")

        if photo.staging_path:
            self.storage.delete_photo(photo.staging_path)
        if photo.original_path:
            self.storage.delete_photo(photo.original_path)
        if photo.watermark_path:
            self.storage.delete_photo(photo.watermark_path)
        if photo.thumbnail_path:
            self.storage.delete_photo(photo.thumbnail_path)

        self.repository.delete(photo)
        return True
