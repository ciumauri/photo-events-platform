"""
Cliente para processamento de imagens com IA (substitui Gemini/Nano Banana).
- Hugging Face Inference API (quando HUGGINGFACE_TOKEN configurado)
- Fallback: Pillow (iluminação, contraste, cores) — sem cota, uso profissional.
"""

import io
import logging
import tempfile
from pathlib import Path
from typing import Any, Dict, Optional

import httpx

logger = logging.getLogger(__name__)

# Super-resolução na Inference API (melhora nitidez; fallback se 503)
HF_MODEL_SUPER_RES = "caidas/real-esrgan"
HF_INFERENCE_URL = "https://api-inference.huggingface.co/models"


class HuggingFaceImageClient:
    """
    Processamento de imagens: tenta Hugging Face; em falha ou sem token usa Pillow.
    Substitui o Gemini (15 req/dia) por opção sem limite restritivo.
    """

    def __init__(self, api_token: Optional[str] = None):
        self.api_token = (api_token or "").strip()
        self.has_auth = bool(self.api_token)
        if not self.has_auth:
            logger.info(
                "Processamento com IA usará Pillow (melhoria automática). "
                "Configure HUGGINGFACE_TOKEN para tentar Hugging Face."
            )

    def edit_image(
        self,
        image_path: str,
        prompt: str = "Improve lighting, colors and contrast",
    ) -> Dict[str, Any]:
        """
        Melhora a imagem: tenta HF (super-res); se falhar, usa Pillow (iluminação/contraste/cores).
        Retorna sempre sucesso com imagem processada (HF ou Pillow).
        """
        try:
            path = Path(image_path)
            if not path.exists():
                return {"success": False, "edited_image_url": None, "error": f"Arquivo não encontrado: {image_path}"}
            image_bytes = path.read_bytes()
        except Exception as e:
            return {"success": False, "edited_image_url": None, "error": str(e)}

        import PIL.Image
        img = PIL.Image.open(io.BytesIO(image_bytes))
        if img.mode != "RGB":
            img = img.convert("RGB")
        max_size = 1024
        if img.width > max_size or img.height > max_size:
            img.thumbnail((max_size, max_size), PIL.Image.Resampling.LANCZOS)

        # 1) Tentar Hugging Face (super-resolução) se token configurado
        if self.has_auth:
            result = self._call_hf_super_resolution(image_bytes)
            if result.get("success") and result.get("edited_image_url"):
                return result
            logger.info("HF indisponível ou falhou, usando Pillow: %s", result.get("error", ""))

        # 2) Fallback: melhoria com Pillow (iluminação, contraste, cores)
        return self._pillow_enhance(img, prompt)

    def _call_hf_super_resolution(self, image_bytes: bytes) -> Dict[str, Any]:
        url = f"{HF_INFERENCE_URL}/{HF_MODEL_SUPER_RES}"
        headers = {"Authorization": f"Bearer {self.api_token}"}
        try:
            with httpx.Client(timeout=45.0) as client:
                response = client.post(url, headers=headers, content=image_bytes)
                if response.status_code == 200 and len(response.content) > 100:
                    with tempfile.NamedTemporaryFile(delete=False, suffix=".jpg") as tmp:
                        tmp.write(response.content)
                        out_path = tmp.name
                    logger.info("✅ Imagem melhorada via Hugging Face (super-res)")
                    return {"success": True, "edited_image_url": out_path, "error": None}
                if response.status_code in (401, 429, 503):
                    err = "Modelo carregando ou limite de uso. Usando processamento local."
                    if response.status_code == 401:
                        err = "Token HF inválido. Usando processamento local."
                    return {"success": False, "edited_image_url": None, "error": err}
        except httpx.TimeoutException:
            return {"success": False, "edited_image_url": None, "error": "Timeout HF."}
        except Exception as e:
            logger.debug("HF falhou: %s", e)
            return {"success": False, "edited_image_url": None, "error": str(e)}
        return {"success": False, "edited_image_url": None, "error": "Resposta inválida."}

    def _pillow_enhance(self, image: "PIL.Image.Image", prompt: str) -> Dict[str, Any]:
        import PIL.ImageEnhance
        prompt_lower = (prompt or "").lower()
        # Melhorar iluminação, contraste, cores
        enhancer = PIL.ImageEnhance.Brightness(image)
        image = enhancer.enhance(1.15)
        enhancer = PIL.ImageEnhance.Contrast(image)
        image = enhancer.enhance(1.15)
        enhancer = PIL.ImageEnhance.Color(image)
        image = enhancer.enhance(1.08)
        with tempfile.NamedTemporaryFile(delete=False, suffix=".jpg") as tmp:
            image.save(tmp.name, quality=92, optimize=True)
            logger.info("✅ Imagem melhorada com Pillow (processamento local)")
            return {"success": True, "edited_image_url": tmp.name, "error": None}
