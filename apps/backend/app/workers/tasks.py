import logging
import os
import tempfile

from app.core.config import settings
from app.core.database import SessionLocal
from app.core.huggingface_client import HuggingFaceImageClient, VALID_STYLES
from app.repositories.photo_repository import PhotoRepository
from app.services.photo_service import PhotoService
from app.services.storage_service import StorageService
from app.workers.celery_app import celery_app

logger = logging.getLogger(__name__)


@celery_app.task(name="photos.process_upload", bind=True)
def process_photo_upload(self, photo_id: str) -> str:
    """
    Fase 1: staging → miniatura + original (sem marca d'água).
    Marcas d'água são enfileiradas em lote só quando todo o álbum conclui a fase 1.
    """
    from uuid import UUID

    pid = UUID(photo_id)
    db = SessionLocal()
    try:
        repo_photo = PhotoRepository(db)
        if not repo_photo.claim_photo_for_processing(pid):
            logger.info("Upload %s: claim ignorado (já processado ou outro worker)", photo_id)
            return photo_id
        service = PhotoService(db)
        service.finalize_queued_upload_fast(pid)
        return photo_id
    except Exception as e:
        logger.exception("Falha na fase 1 (derivados) da foto %s", photo_id)
        try:
            PhotoService(db).mark_photo_failed(pid, str(e))
        except Exception:
            logger.exception("mark_photo_failed falhou para %s", photo_id)
        raise
    finally:
        db.close()


@celery_app.task(name="photos.apply_album_watermarks", bind=True)
def apply_album_watermarks_task(self, album_id: str) -> dict:
    """Fase 2 (lote): marcas d'água após miniaturas + originais de todo o álbum."""
    from uuid import UUID

    db = SessionLocal()
    try:
        return PhotoService(db).schedule_album_watermarks(UUID(album_id))
    finally:
        db.close()


@celery_app.task(name="photos.apply_watermark", bind=True)
def apply_photo_watermark_task(self, photo_id: str) -> None:
    """Fase 2 (por foto): marca d'água e embedding facial."""
    from uuid import UUID

    pid = UUID(photo_id)
    db = SessionLocal()
    try:
        PhotoService(db).apply_watermark_for_queued_photo(pid)
    except Exception as e:
        logger.exception("Falha na marca d'água da foto %s", photo_id)
        try:
            PhotoService(db).mark_photo_failed(pid, str(e))
        except Exception:
            logger.exception("mark_photo_failed falhou para %s", photo_id)
        raise
    finally:
        db.close()


@celery_app.task(name="photos.extract_face_embedding", bind=True)
def extract_face_embedding_task(self, photo_id: str, force: bool = False) -> None:
    """Fase 3 (fila photo_ai): embedding facial — não bloqueia miniatura/marca d'água."""
    from uuid import UUID

    pid = UUID(photo_id)
    db = SessionLocal()
    try:
        PhotoService(db).extract_face_embedding_for_photo(pid, force=force)
    except Exception:
        logger.exception("Falha no embedding facial da foto %s", photo_id)
    finally:
        db.close()


@celery_app.task(name="photo_ai.edit", bind=True)
def process_photo_ai_edit(self, input_s3_path: str, prompt: str, style: str = "enhance") -> dict:
    """
    Baixa imagem do staging, aplica IA, grava em jobs/{task_id}/out.jpg e apaga entrada.
    Retorno vai para o result backend (path S3 do resultado).
    """
    job_id = self.request.id
    storage = StorageService()
    raw = storage.download_file(input_s3_path)
    style_key = (style or "enhance").lower().strip()
    if style_key not in VALID_STYLES:
        style_key = "enhance"

    with tempfile.NamedTemporaryFile(delete=False, suffix=".jpg") as tmp:
        tmp.write(raw)
        tmp_path = tmp.name
    processed_image_path = None
    try:
        client = HuggingFaceImageClient(api_token=settings.huggingface_token)
        result = client.edit_image(
            tmp_path,
            prompt=prompt or "Improve lighting, colors and contrast",
            style=style_key,
        )
        if not result.get("success"):
            raise RuntimeError(result.get("error") or "Erro ao processar imagem")
        processed_image_path = result.get("edited_image_url")
        if not processed_image_path or not os.path.exists(processed_image_path):
            raise RuntimeError("Imagem processada não encontrada")
        with open(processed_image_path, "rb") as f:
            out_bytes = f.read()
        out_path = storage.upload_job_output(job_id, out_bytes, suffix="jpg")
        try:
            storage.delete_photo(input_s3_path)
        except Exception as ex:
            logger.warning("Não apagou staging IA %s: %s", input_s3_path, ex)
        return {"output_path": out_path}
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
