from io import BytesIO
import logging
import os
import tempfile
import uuid
from concurrent.futures import ThreadPoolExecutor
from uuid import UUID

from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.photo import Photo, PhotoProcessingStatus
from app.repositories.photo_repository import PhotoRepository, DuplicatePhotoError
from app.repositories.album_repository import AlbumRepository
from app.services.album_service import AlbumService
from app.services.album_permission_service import AlbumPermissionService
from app.services.storage_service import StorageService
from app.services.watermark_service import WatermarkService
from app.services.image_orientation import normalize_image_bytes_exif
from app.services.thumbnail_service import ThumbnailService
from app.utils.photo_content_hash import compute_photo_content_hash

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

    def _validate_album(self, album_id: UUID, user_id: UUID, *, is_admin: bool = False):
        album = self.album_repository.get_by_id(album_id)
        if not album:
            raise ValueError("Álbum não encontrado")
        permissions = AlbumPermissionService(self.db)
        if not permissions.can_upload(user_id, album_id, is_admin=is_admin):
            raise ValueError("Sem permissão para enviar fotos neste álbum")
        return album

    def _ensure_album_accepts_direct_photos(self, album) -> None:
        """Qualquer álbum raiz aceita fotos na pasta raiz; pastas internas são opcionais."""
        return

    def _activate_album_after_photo(self, album_id: UUID) -> None:
        album = self.album_repository.get_by_id(album_id)
        if album:
            AlbumService(self.db).activate_on_photo_upload(album)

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
        # Miniatura primeiro (menos bytes ao R2), depois original; marca d'água por último (mais pesada).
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
        original_file = BytesIO(processed_file_content)
        original_path = self.storage.upload_photo(
            album_id=album.id,
            album_name=album.name,
            photo_id=photo_id,
            file_content=original_file,
            filename=filename,
            is_watermark=False,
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
            return self.face_recognition_service.serialize_photo_face_embeddings(
                raw_file_content
            )
        except Exception as e:
            logger.warning("Não foi possível extrair embedding facial: %s", e)
            return None

    def _schedule_face_embedding_if_needed(self, photo_id: UUID, *, force: bool = False) -> None:
        """Enfileira embedding facial quando o original existe e ainda não foi indexado."""
        if not settings.photo_face_embedding_enabled or not settings.celery_configured:
            return
        photo = self.repository.get_by_id(photo_id)
        if not photo or not photo.original_path:
            return
        if photo.face_embedding is not None and not force:
            return
        from app.workers.tasks import extract_face_embedding_task

        extract_face_embedding_task.delay(str(photo_id), force=force)

    def _ensure_not_duplicate(self, album_id: UUID, content_hash: str) -> None:
        if self.repository.find_active_by_album_and_content_hash(album_id, content_hash):
            raise DuplicatePhotoError("Esta foto já foi enviada para este álbum.")

    def _persist_photo_record(
        self,
        album,
        photo_id: UUID,
        raw_file_content: bytes,
        filename: str,
        treat_with_ai: bool,
        ai_style: str,
        content_hash: str,
        existing: Photo | None = None,
    ) -> Photo:
        processed_file_content, ai_ok = self._apply_ai_if_requested(
            raw_file_content, treat_with_ai, ai_style
        )
        processed_file_content = normalize_image_bytes_exif(processed_file_content)
        original_path, watermark_path, thumbnail_path = self._upload_derivatives(
            album, photo_id, processed_file_content, filename
        )
        face_embedding = self._face_embedding_from(processed_file_content)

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
            existing.content_hash = content_hash
            saved = self.repository.save(existing)
            self._activate_album_after_photo(album.id)
            return saved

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
            content_hash=content_hash,
        )
        created = self.repository.create(photo)
        self._activate_album_after_photo(album.id)
        return created

    def upload_photo(
        self,
        album_id: UUID,
        file_content: bytes,
        filename: str,
        photographer_id: UUID,
        treat_with_ai: bool = False,
        ai_style: str = "enhance",
        *,
        is_admin: bool = False,
    ) -> Photo:
        album = self._validate_album(album_id, photographer_id, is_admin=is_admin)
        self._ensure_album_accepts_direct_photos(album)
        content_hash = compute_photo_content_hash(file_content)
        self._ensure_not_duplicate(album.id, content_hash)
        photo_id = uuid.uuid4()
        return self._persist_photo_record(
            album, photo_id, file_content, filename, treat_with_ai, ai_style, content_hash, existing=None
        )

    def enqueue_upload_photo(
        self,
        album_id: UUID,
        file_content: bytes,
        filename: str,
        photographer_id: UUID,
        treat_with_ai: bool = False,
        ai_style: str = "enhance",
        *,
        is_admin: bool = False,
    ) -> tuple[Photo, str]:
        """
        Grava staging no S3, cria foto pending e enfileira processamento.
        Retorna (Photo, celery_task_id).
        """
        if not settings.celery_configured:
            raise RuntimeError("Fila desabilitada: defina CELERY_BROKER_URL")
        album = self._validate_album(album_id, photographer_id, is_admin=is_admin)
        self._ensure_album_accepts_direct_photos(album)
        content_hash = compute_photo_content_hash(file_content)
        self._ensure_not_duplicate(album_id, content_hash)
        photo_id = uuid.uuid4()
        staging_path = self.storage.upload_staging(photo_id, file_content, filename)
        style = (ai_style or "enhance").lower().strip()[:64] or "enhance"
        photo = Photo(
            id=photo_id,
            album_id=album_id,
            original_path=None,
            watermark_path=None,
            thumbnail_path=None,
            content_hash=content_hash,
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

    def finalize_queued_upload_fast(self, photo_id: UUID) -> None:
        """
        Worker fase 1: staging → miniatura cedo → original (sem marca d'água).
        Após gravar a miniatura, `processing_status` passa a `ready` para a galeria
        expor `thumbnail_url` de imediato; a marca d'água corre na fase 2.
        """
        photo = self.repository.get_by_id(photo_id)
        if not photo or photo.processing_status != PhotoProcessingStatus.PROCESSING.value:
            logger.info("finalize_queued_upload_fast: foto %s ignorada (estado inválido)", photo_id)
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
        raw = normalize_image_bytes_exif(raw)
        try:
            self.storage.delete_photo(photo.staging_path)
        except Exception as e:
            logger.warning("Não foi possível apagar staging %s: %s", photo.staging_path, e)

        ext = photo.staging_path.rsplit(".", 1)[-1] if "." in photo.staging_path else "jpg"
        filename = f"photo.{ext}"
        style = (photo.ai_style or "enhance").lower().strip()[:64] or "enhance"

        old_thumb_s3: str | None = None

        if photo.treat_with_ai:
            # Miniatura a partir do bruto antes do Hugging Face — a grelha deixa de esperar pela IA.
            early_thumb = self.thumbnail_service.generate_thumbnail(raw, max_size=480, quality=48)
            early_thumb_io = BytesIO(early_thumb)
            photo.thumbnail_path = self.storage.upload_photo(
                album_id=album.id,
                album_name=album.name,
                photo_id=photo_id,
                file_content=early_thumb_io,
                filename=filename,
                is_watermark=False,
                is_thumbnail=True,
            )
            photo.staging_path = None
            photo.processing_error = None
            photo.processing_status = PhotoProcessingStatus.READY.value
            self.repository.save(photo)

            processed_file_content, ai_ok = self._apply_ai_if_requested(
                raw,
                True,
                photo.ai_style or "enhance",
            )
        else:
            processed_file_content = raw
            ai_ok = False

            def _upload_original_from_raw() -> str:
                return self.storage.upload_photo(
                    album_id=album.id,
                    album_name=album.name,
                    photo_id=photo_id,
                    file_content=BytesIO(raw),
                    filename=filename,
                    is_watermark=False,
                )

            # Original (ficheiro grande → R2) em paralelo com miniatura (CPU + upload pequeno).
            with ThreadPoolExecutor(max_workers=1) as pool:
                fut_original = pool.submit(_upload_original_from_raw)
                thumb_io = BytesIO(
                    self.thumbnail_service.generate_thumbnail(
                        raw, max_size=480, quality=48
                    )
                )
                photo.thumbnail_path = self.storage.upload_photo(
                    album_id=album.id,
                    album_name=album.name,
                    photo_id=photo_id,
                    file_content=thumb_io,
                    filename=filename,
                    is_watermark=False,
                    is_thumbnail=True,
                )
                photo.staging_path = None
                photo.processing_error = None
                photo.processing_status = PhotoProcessingStatus.READY.value
                self.repository.save(photo)
                photo.original_path = fut_original.result()

        if photo.treat_with_ai:
            original_file = BytesIO(processed_file_content)
            photo.original_path = self.storage.upload_photo(
                album_id=album.id,
                album_name=album.name,
                photo_id=photo_id,
                file_content=original_file,
                filename=filename,
                is_watermark=False,
            )
            old_thumb_s3 = photo.thumbnail_path
            final_thumb = self.thumbnail_service.generate_thumbnail(
                processed_file_content, max_size=480, quality=48
            )
            final_thumb_io = BytesIO(final_thumb)
            photo.thumbnail_path = self.storage.upload_photo(
                album_id=album.id,
                album_name=album.name,
                photo_id=photo_id,
                file_content=final_thumb_io,
                filename=filename,
                is_watermark=False,
                is_thumbnail=True,
            )

        photo.ai_processed = ai_ok if photo.treat_with_ai else False
        photo.ai_style = style
        photo.staging_path = None
        photo.processing_error = None
        photo.processing_status = PhotoProcessingStatus.READY.value
        self.repository.save(photo)
        self._activate_album_after_photo(album.id)

        if old_thumb_s3:
            try:
                self.storage.delete_photo(old_thumb_s3)
            except Exception as ex:
                logger.warning("Não apagou miniatura antiga %s: %s", old_thumb_s3, ex)

        self._schedule_face_embedding_if_needed(photo_id)
        self.maybe_schedule_album_watermarks(album.id)

    def apply_watermark_for_queued_photo(self, photo_id: UUID) -> None:
        """
        Worker fase 2: gera marca d'água e embedding a partir do original já no storage.
        Idempotente se `watermark_path` já existir.
        """
        photo = self.repository.get_by_id(photo_id)
        if not photo:
            logger.info("apply_watermark: foto %s inexistente", photo_id)
            return
        if photo.watermark_path:
            self._schedule_face_embedding_if_needed(photo_id)
            return
        if not photo.original_path:
            logger.warning("apply_watermark: foto %s sem original_path", photo_id)
            return

        album = self.album_repository.get_by_id(photo.album_id)
        if not album:
            self.mark_photo_failed(photo_id, "Álbum não encontrado")
            return

        ext = photo.original_path.rsplit(".", 1)[-1] if "." in photo.original_path else "jpg"
        filename = f"photo.{ext}"

        try:
            processed_bytes = self.storage.download_file(photo.original_path)
            watermarked_content = self.watermark_service.apply_watermark(processed_bytes)
            watermark_file = BytesIO(watermarked_content)
            photo.watermark_path = self.storage.upload_photo(
                album_id=album.id,
                album_name=album.name,
                photo_id=photo_id,
                file_content=watermark_file,
                filename=filename,
                is_watermark=True,
            )
            photo.processing_status = PhotoProcessingStatus.READY.value
            photo.processing_error = None
            self.repository.save(photo)
            self._activate_album_after_photo(album.id)
            self._schedule_face_embedding_if_needed(photo_id)
        except Exception as e:
            logger.exception("Marca d'água ou embedding falhou para foto %s", photo_id)
            self.mark_photo_failed(photo_id, str(e))

    def extract_face_embedding_for_photo(self, photo_id: UUID, *, force: bool = False) -> None:
        """Worker fase 3: embedding facial (fila photo_ai, não bloqueia galeria)."""
        photo = self.repository.get_by_id(photo_id)
        if not photo or not photo.original_path:
            return
        if photo.face_embedding is not None and not force:
            return
        try:
            processed_bytes = self.storage.download_file(photo.original_path)
            photo.face_embedding = self._face_embedding_from(processed_bytes)
            self.repository.save(photo)
        except Exception as e:
            logger.warning("Embedding facial falhou para foto %s: %s", photo_id, e)

    def mark_photo_failed(self, photo_id: UUID, message: str) -> None:
        photo = self.repository.get_by_id(photo_id)
        if not photo:
            return
        album_id = photo.album_id
        photo.processing_status = PhotoProcessingStatus.FAILED.value
        photo.processing_error = message[:4000] if message else None
        photo.staging_path = None
        self.repository.save(photo)
        self.maybe_schedule_album_watermarks(album_id)

    def album_phase1_pending_count(self, album_id: UUID) -> int:
        """
        Fotos do álbum ainda na fase 1 (miniatura + original).
        Enquanto > 0, marcas d'água ficam em espera.
        """
        pending = 0
        for photo in self.repository.get_by_album(album_id):
            if photo.staging_path:
                pending += 1
                continue
            status = getattr(photo, "processing_status", None) or PhotoProcessingStatus.READY.value
            if status in (
                PhotoProcessingStatus.PENDING.value,
                PhotoProcessingStatus.PROCESSING.value,
            ):
                if photo.thumbnail_path and photo.original_path:
                    continue
                pending += 1
                continue
            if status != PhotoProcessingStatus.FAILED.value and (
                not photo.thumbnail_path or not photo.original_path
            ):
                pending += 1
        return pending

    def schedule_album_watermarks(self, album_id: UUID) -> dict:
        """
        Enfileira marca d'água para todas as fotos prontas (thumb + original) sem watermark.
        Só corre quando a fase 1 do álbum inteiro terminou.
        """
        if self.album_phase1_pending_count(album_id) > 0:
            return {"scheduled": 0, "skipped_pending_phase1": True}

        from app.workers.tasks import apply_photo_watermark_task

        scheduled = 0
        for photo in self.repository.get_by_album(album_id):
            if photo.watermark_path or not photo.original_path:
                continue
            apply_photo_watermark_task.delay(str(photo.id))
            scheduled += 1
        return {"scheduled": scheduled, "skipped_pending_phase1": False}

    def schedule_album_face_embeddings(self, album_id: UUID, *, force: bool = False) -> dict:
        """Enfileira embedding facial para fotos com original mas sem índice facial."""
        if not settings.photo_face_embedding_enabled or not settings.celery_configured:
            return {"scheduled": 0}

        album_ids = self.get_facial_search_album_ids(album_id)[1]
        scheduled = 0
        for photo in self.repository.get_by_album_ids(album_ids):
            if not photo.original_path:
                continue
            if photo.face_embedding is not None and not force:
                continue
            self._schedule_face_embedding_if_needed(photo.id, force=force)
            scheduled += 1
        return {"scheduled": scheduled}

    def maybe_schedule_album_watermarks(self, album_id: UUID) -> bool:
        """Dispara lote de marcas d'água quando não há mais fotos pendentes na fase 1."""
        if not settings.celery_configured:
            return False
        if self.album_phase1_pending_count(album_id) > 0:
            return False
        from app.workers.tasks import apply_album_watermarks_task

        apply_album_watermarks_task.delay(str(album_id))
        return True

    def requeue_stuck_photos_for_album(self, album_id: UUID, *, force_embeddings: bool = False) -> dict:
        """
        Re-enfileira fotos presas em pending/failed/processing.
        - Com staging_path: fase 1 (miniatura + original).
        - Marcas d'água: só em lote após a fase 1 de todo o álbum.
        """
        if not settings.celery_configured:
            raise RuntimeError("Fila desabilitada: defina CELERY_BROKER_URL")

        from app.workers.tasks import process_photo_upload

        photos = self.repository.get_by_album(album_id)
        album = self.album_repository.get_by_id(album_id)
        requeued_full = 0
        requeued_watermark = 0
        requeued_embedding = 0
        healed = 0
        skipped = 0

        for photo in photos:
            if album and self.heal_photo_from_storage(photo, album, scan_storage=True):
                healed += 1

            status = getattr(photo, "processing_status", None) or PhotoProcessingStatus.READY.value
            if status == PhotoProcessingStatus.READY.value and photo.watermark_path:
                skipped += 1
                continue

            needs_phase1 = (
                photo.staging_path
                or status == PhotoProcessingStatus.PENDING.value
                or (
                    status == PhotoProcessingStatus.PROCESSING.value
                    and (not photo.thumbnail_path or not photo.original_path)
                )
            )
            if needs_phase1:
                photo.processing_status = PhotoProcessingStatus.PENDING.value
                photo.processing_error = None
                async_result = process_photo_upload.delay(str(photo.id))
                photo.celery_task_id = async_result.id
                self.repository.save(photo)
                requeued_full += 1
                continue

            if status == PhotoProcessingStatus.FAILED.value and not photo.thumbnail_path:
                skipped += 1
                continue

            skipped += 1

        wm_result = self.schedule_album_watermarks(album_id)
        requeued_watermark = wm_result.get("scheduled", 0)
        embed_result = self.schedule_album_face_embeddings(album_id, force=force_embeddings)
        requeued_embedding = embed_result.get("scheduled", 0)

        return {
            "album_id": album_id,
            "requeued_full": requeued_full,
            "requeued_watermark": requeued_watermark,
            "requeued_embedding": requeued_embedding,
            "healed": healed,
            "skipped": skipped,
            "total": len(photos),
        }

    def _photo_needs_storage_heal(self, photo: Photo) -> bool:
        status = getattr(photo, "processing_status", None) or PhotoProcessingStatus.READY.value
        if status in (
            PhotoProcessingStatus.PENDING.value,
            PhotoProcessingStatus.PROCESSING.value,
            PhotoProcessingStatus.FAILED.value,
        ):
            return True
        return not photo.thumbnail_path

    def heal_photo_from_storage(self, photo: Photo, album, *, scan_storage: bool = True) -> bool:
        """
        Alinha paths/status com ficheiros já no R2.
        - thumb no DB mas status preso → ready (rápido, sem HEAD)
        - thumb só no R2 → grava path e ready (scan_storage=True)
        """
        if not album:
            return False

        changed = False

        if photo.thumbnail_path:
            if photo.processing_status != PhotoProcessingStatus.READY.value:
                photo.processing_status = PhotoProcessingStatus.READY.value
                photo.processing_error = None
                changed = True
        elif scan_storage:
            found_thumb = self.storage.find_derivative_path(album.name, photo.id, "thumbnail")
            if found_thumb:
                photo.thumbnail_path = found_thumb
                photo.processing_status = PhotoProcessingStatus.READY.value
                photo.processing_error = None
                changed = True

        if scan_storage and not photo.watermark_path:
            found_wm = self.storage.find_derivative_path(album.name, photo.id, "watermark")
            if found_wm:
                photo.watermark_path = found_wm
                changed = True

        if scan_storage and not photo.original_path:
            found_orig = self.storage.find_derivative_path(album.name, photo.id, "original")
            if found_orig:
                photo.original_path = found_orig
                changed = True

        if changed:
            self.repository.save(photo)
        return changed

    def _heal_album_photos_if_needed(
        self, album_id: UUID, photos: list[Photo], *, scan_storage: bool = False
    ) -> None:
        """Na listagem: só corrige status quando o path já está no DB (sem HEAD no R2)."""
        if not photos:
            return
        album = self.album_repository.get_by_id(album_id)
        if not album:
            return
        for photo in photos:
            if self._photo_needs_storage_heal(photo):
                self.heal_photo_from_storage(photo, album, scan_storage=scan_storage)

    def get_photo(self, photo_id: UUID) -> Photo | None:
        return self.repository.get_by_id(photo_id)

    def list_photos_by_album(self, album_id: UUID) -> list[Photo]:
        return self.repository.get_by_album(album_id)

    def get_facial_search_album_ids(self, album_id: UUID) -> tuple[UUID, list[UUID]]:
        """Raiz do álbum + todos os descendentes (pastas incluídas)."""
        root_id = self.album_repository.get_root_album_id(album_id)
        branch_ids = self.album_repository.get_branch_album_ids(root_id)
        return root_id, branch_ids

    def list_photos_for_facial_search(self, album_id: UUID) -> tuple[UUID, list[Photo]]:
        """Fotos da raiz e subpastas — usado na busca facial."""
        root_id, album_ids = self.get_facial_search_album_ids(album_id)
        return root_id, self.repository.get_by_album_ids(album_ids)

    def list_photos_by_album_paginated(
        self, album_id: UUID, *, page: int = 1, page_size: int = 100
    ) -> tuple[list[Photo], int]:
        page = max(1, page)
        page_size = max(1, min(100, page_size))
        total = self.repository.count_by_album(album_id)
        skip = (page - 1) * page_size
        photos = self.repository.get_by_album_paginated(
            album_id, skip=skip, limit=page_size
        )
        self._heal_album_photos_if_needed(album_id, photos)
        return photos, total

    def list_photos_by_album_ids(
        self, album_id: UUID, photo_ids: list[UUID]
    ) -> list[Photo]:
        photos = self.repository.get_by_album_and_ids(album_id, photo_ids)
        self._heal_album_photos_if_needed(album_id, photos)
        return photos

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
