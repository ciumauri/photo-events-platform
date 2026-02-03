"""
Cliente para processamento de imagens com IA (substitui Gemini/Nano Banana).
- Hugging Face Inference API (quando HUGGINGFACE_TOKEN configurado) — super-res
- Pillow: melhoria (iluminação/contraste/cores) e estilos (P&B, sépia).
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

# Estilos disponíveis para tratamento com IA
STYLE_ENHANCE = "enhance"   # Melhorar iluminação/contraste/cores (padrão)
STYLE_GRAYSCALE = "grayscale"  # P&B
STYLE_SEPIA = "sepia"
VALID_STYLES = (STYLE_ENHANCE, STYLE_GRAYSCALE, STYLE_SEPIA)


class HuggingFaceImageClient:
    """
    Processamento de imagens: tenta Hugging Face; em falha ou sem token usa Pillow.
    Suporta estilos: enhance (padrão), grayscale (P&B), sepia.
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
        style: str = STYLE_ENHANCE,
    ) -> Dict[str, Any]:
        """
        Melhora ou aplica estilo na imagem.
        - style=enhance: tenta HF (super-res); fallback Pillow (iluminação/contraste/cores).
        - style=grayscale: P&B (Pillow).
        - style=sepia: sépia (Pillow).
        """
        style = (style or STYLE_ENHANCE).lower().strip()
        if style not in VALID_STYLES:
            style = STYLE_ENHANCE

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

        # P&B ou sépia: só Pillow (HF super-res não aplica estilo)
        if style == STYLE_GRAYSCALE or style == STYLE_SEPIA:
            return self._pillow_enhance(img, prompt, style=style)

        # enhance: tentar HF super-res primeiro
        if self.has_auth:
            result = self._call_hf_super_resolution(image_bytes)
            if result.get("success") and result.get("edited_image_url"):
                return result
            logger.info("HF indisponível ou falhou, usando Pillow: %s", result.get("error", ""))

        return self._pillow_enhance(img, prompt, style=STYLE_ENHANCE)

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

    def _pillow_enhance(
        self, image: "PIL.Image.Image", prompt: str, style: str = STYLE_ENHANCE
    ) -> Dict[str, Any]:
        import PIL.ImageEnhance
        # Melhorar iluminação, contraste, cores (para todos os estilos)
        enhancer = PIL.ImageEnhance.Brightness(image)
        image = enhancer.enhance(1.15)
        enhancer = PIL.ImageEnhance.Contrast(image)
        image = enhancer.enhance(1.15)
        enhancer = PIL.ImageEnhance.Color(image)
        image = enhancer.enhance(1.08)
        # Aplicar estilo (P&B ou sépia) se solicitado
        image = self._apply_style(image, style)
        with tempfile.NamedTemporaryFile(delete=False, suffix=".jpg") as tmp:
            image.save(tmp.name, quality=92, optimize=True)
            msg = {
                STYLE_ENHANCE: "melhorada",
                STYLE_GRAYSCALE: "P&B",
                STYLE_SEPIA: "sépia",
            }.get(style, "melhorada")
            logger.info("✅ Imagem %s com Pillow (processamento local)", msg)
            return {"success": True, "edited_image_url": tmp.name, "error": None}

    def _apply_style(self, image: "PIL.Image.Image", style: str) -> "PIL.Image.Image":
        """Aplica estilo grayscale (P&B) ou sepia; enhance deixa como está."""
        if style == STYLE_GRAYSCALE:
            gray = image.convert("L")
            return gray.convert("RGB")
        if style == STYLE_SEPIA:
            return self._sepia(image)
        return image

    def _sepia(self, image: "PIL.Image.Image") -> "PIL.Image.Image":
        """Aplica tom sépia (matriz clássica). Usa getdata/putdata para ser rápido."""
        import PIL.Image
        data = list(image.getdata())
        out_data = []
        for r, g, b in data:
            r2 = min(255, int(r * 0.393 + g * 0.769 + b * 0.189))
            g2 = min(255, int(r * 0.349 + g * 0.686 + b * 0.168))
            b2 = min(255, int(r * 0.272 + g * 0.534 + b * 0.131))
            out_data.append((r2, g2, b2))
        out = PIL.Image.new("RGB", image.size)
        out.putdata(out_data)
        return out
