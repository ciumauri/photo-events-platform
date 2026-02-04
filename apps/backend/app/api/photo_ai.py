"""
API de edição de imagens com IA (Hugging Face / Pillow).
Substitui o editor que usava Google Gemini.
"""

import base64
import logging
import tempfile
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from app.api.dependencies import get_current_user, require_role
from app.core.config import settings
from app.core.huggingface_client import HuggingFaceImageClient, STYLE_ENHANCE
from app.models.user import User, UserPlan

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/photo-ai", tags=["photo-ai"])


class EditImageRequest(BaseModel):
    prompt: str = "Improve lighting, colors and contrast"
    original_image_b64: str


class EditImageResponse(BaseModel):
    success: bool
    image_b64: str | None = None
    message: str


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
        client = HuggingFaceImageClient(api_token=settings.huggingface_token)
        result = client.edit_image(
            tmp_path,
            prompt=body.prompt or "Improve lighting, colors and contrast",
            style=STYLE_ENHANCE,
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
