"""
API de edição de imagens com IA (Hugging Face / Pillow).
Substitui o editor que usava Google Gemini.
"""

import base64
import logging
import tempfile
from uuid import uuid4

from celery.result import AsyncResult
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from app.api.dependencies import get_current_user, require_role
from app.core.config import settings
from app.core.huggingface_client import HuggingFaceImageClient, STYLE_ENHANCE, VALID_STYLES
from app.models.user import User, UserPlan
from app.services.storage_service import StorageService
from app.workers.celery_app import celery_app
from app.workers.tasks import process_photo_ai_edit

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/photo-ai", tags=["photo-ai"])


class EditImageRequest(BaseModel):
    prompt: str = "Improve lighting, colors and contrast"
    original_image_b64: str
    style: str = "enhance"


class EditImageResponse(BaseModel):
    success: bool
    image_b64: str | None = None
    message: str


class EditImageAsyncQueuedResponse(BaseModel):
    task_id: str
    status: str = "queued"


class EditImageJobStatusResponse(BaseModel):
    state: str
    image_url: str | None = None
    message: str | None = None


@router.post("/edit-image", response_model=EditImageResponse)
async def edit_image(
    body: EditImageRequest,
    current_user: User = Depends(require_role(["PHOTOGRAPHER", "ADMIN"])),
):
    """
    Edita uma imagem com IA (Hugging Face super-res ou Pillow local).
    Apenas usuários com plano pago (PRO ou superior). FREE não tem acesso.
    """
    if current_user.plan == UserPlan.FREE:
        raise HTTPException(
            status_code=403,
            detail="Edição de imagem com IA é exclusiva para planos pagos. Faça upgrade para PRO ou superior.",
        )
    raw_b64 = body.original_image_b64
    if raw_b64.startswith("data:"):
        raw_b64 = raw_b64.split(",", 1)[-1].strip()
    try:
        image_bytes = base64.b64decode(raw_b64)
    except Exception as e:
        logger.warning("edit-image: base64 inválido: %s", e)
        raise HTTPException(status_code=400, detail="Imagem em base64 inválida")

    if len(image_bytes) > 10 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Imagem muito grande (máx. 10MB)")

    with tempfile.NamedTemporaryFile(delete=False, suffix=".jpg") as tmp:
        tmp.write(image_bytes)
        tmp_path = tmp.name

    try:
        style = (body.style or STYLE_ENHANCE).lower().strip()
        if style not in VALID_STYLES:
            style = STYLE_ENHANCE
        client = HuggingFaceImageClient(api_token=settings.huggingface_token)
        result = client.edit_image(
            tmp_path,
            prompt=body.prompt or "Improve lighting, colors and contrast",
            style=style,
        )
        if not result.get("success"):
            return EditImageResponse(
                success=False,
                image_b64=None,
                message=result.get("error") or "Erro ao processar imagem",
            )
        out_path = result.get("edited_image_url")
        if not out_path:
            return EditImageResponse(success=False, image_b64=None, message="Resultado vazio")
        try:
            with open(out_path, "rb") as f:
                out_bytes = f.read()
            b64_out = base64.b64encode(out_bytes).decode("utf-8")
            data_url = f"data:image/jpeg;base64,{b64_out}"
            return EditImageResponse(success=True, image_b64=data_url, message="OK")
        finally:
            import os
            try:
                os.unlink(out_path)
            except OSError:
                pass
    except Exception as e:
        logger.exception("edit-image: erro ao processar")
        return EditImageResponse(success=False, image_b64=None, message=str(e))
    finally:
        import os
        try:
            os.unlink(tmp_path)
        except OSError:
            pass


@router.post("/edit-image-async", response_model=EditImageAsyncQueuedResponse, status_code=202)
async def edit_image_async(
    body: EditImageRequest,
    current_user: User = Depends(require_role(["PHOTOGRAPHER", "ADMIN"])),
):
    """
    Enfileira edição com IA (fila `photo_ai`). Requer Celery + Redis.
    Consulte GET /api/photo-ai/edit-jobs/{task_id} até `state=SUCCESS`.
    """
    if not settings.celery_configured:
        raise HTTPException(
            status_code=503,
            detail="Fila assíncrona indisponível. Configure CELERY_BROKER_URL (e worker).",
        )
    if current_user.plan == UserPlan.FREE:
        raise HTTPException(
            status_code=403,
            detail="Edição de imagem com IA é exclusiva para planos pagos. Faça upgrade para PRO ou superior.",
        )
    raw_b64 = body.original_image_b64
    if raw_b64.startswith("data:"):
        raw_b64 = raw_b64.split(",", 1)[-1].strip()
    try:
        image_bytes = base64.b64decode(raw_b64)
    except Exception as e:
        logger.warning("edit-image-async: base64 inválido: %s", e)
        raise HTTPException(status_code=400, detail="Imagem em base64 inválida")
    if len(image_bytes) > 10 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Imagem muito grande (máx. 10MB)")

    style = (body.style or STYLE_ENHANCE).lower().strip()
    if style not in VALID_STYLES:
        style = STYLE_ENHANCE

    storage = StorageService()
    token = str(uuid4())
    try:
        input_path = storage.upload_photo_ai_input(token, image_bytes)
    except PermissionError as e:
        raise HTTPException(status_code=403, detail=str(e))
    ar = process_photo_ai_edit.delay(
        input_path,
        body.prompt or "Improve lighting, colors and contrast",
        style,
    )
    return EditImageAsyncQueuedResponse(task_id=ar.id, status="queued")


@router.get("/edit-jobs/{task_id}", response_model=EditImageJobStatusResponse)
async def edit_image_job_status(
    task_id: str,
    current_user: User = Depends(require_role(["PHOTOGRAPHER", "ADMIN"])),
):
    """Estado de um job de edição IA (resultado em URL pré-assinada quando concluído)."""
    if not settings.celery_configured:
        raise HTTPException(status_code=503, detail="Fila assíncrona indisponível.")
    if current_user.plan == UserPlan.FREE:
        raise HTTPException(status_code=403, detail="Recurso exclusivo para planos pagos.")

    ar = AsyncResult(task_id, app=celery_app)
    if ar.state == "PENDING":
        return EditImageJobStatusResponse(state="PENDING", image_url=None, message=None)
    if ar.state == "STARTED":
        return EditImageJobStatusResponse(state="STARTED", image_url=None, message=None)
    if ar.state == "FAILURE":
        err = str(ar.info) if ar.info else "Falha desconhecida"
        return EditImageJobStatusResponse(state="FAILURE", image_url=None, message=err)
    if ar.successful():
        payload = ar.result or {}
        out_path = payload.get("output_path")
        if not out_path:
            return EditImageJobStatusResponse(
                state="SUCCESS", image_url=None, message="Resultado sem caminho"
            )
        storage = StorageService()
        url = storage.get_presigned_url(out_path, expiration=3600)
        return EditImageJobStatusResponse(state="SUCCESS", image_url=url, message=None)
    return EditImageJobStatusResponse(state=ar.state, image_url=None, message=None)
