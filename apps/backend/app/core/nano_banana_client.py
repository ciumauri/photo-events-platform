"""
Cliente para Google Gemini Nano Banana Fast - Edição de Imagens
Serviço GRATUITO para editar/melhorar fotos existentes
"""

import logging
import base64
from typing import Optional, Dict, Any

import httpx

logger = logging.getLogger(__name__)


class NanoBananaClient:
    """Cliente para Google Gemini Nano Banana Fast (edição de imagens)"""
    
    BASE_URL = "https://generativelanguage.googleapis.com/v1beta/models"
    MODEL = "gemini-2.0-flash"  # Nano Banana Fast
    
    def __init__(self, api_key: Optional[str] = None):
        """
        Inicializa cliente Nano Banana
        
        Args:
            api_key: Google Gemini API Key (usa settings se não fornecido)
        """
        from app.core.config import settings
        
        self.api_key = api_key or settings.google_gemini_api_key
        
        if not self.api_key:
            raise ValueError("GOOGLE_GEMINI_API_KEY não configurada")
        
        self.timeout = httpx.Timeout(60.0)
    
    def _encode_image_to_base64(self, image_data: bytes) -> str:
        """Codifica dados de imagem para base64"""
        return base64.standard_b64encode(image_data).decode("utf-8")
    
    def _get_image_media_type(self, image_data: bytes) -> str:
        """Detecta tipo de mídia da imagem"""
        if image_data.startswith(b'\xff\xd8\xff'):
            return "image/jpeg"
        elif image_data.startswith(b'\x89PNG'):
            return "image/png"
        elif image_data.startswith(b'RIFF') and b'WEBP' in image_data[:12]:
            return "image/webp"
        else:
            return "image/jpeg"
    
    def edit_image(
        self,
        image_path: str,
        prompt: str = "Melhore a iluminação, cores e contraste",
    ) -> Dict[str, Any]:
        """
        Edita uma imagem existente com Nano Banana Fast
        
        Args:
            image_path: Caminho da imagem (local ou S3)
            prompt: Descrição do que editar
            
        Returns:
            Dicionário com:
            - success: bool
            - edited_image_url: str (caminho da imagem editada)
            - error: str (se falhou)
        """
        
        try:
            # TODO: Implementar download do S3 quando boto3 estiver configurado
            # Por enquanto, apenas retorna mock
            
            logger.info(f"Editando imagem com Nano Banana: {image_path}")
            logger.info(f"Prompt: {prompt}")
            
            # Mock: Gemini sempre retorna sucesso (em produção, fazer chamada real)
            return {
                "success": True,
                "edited_image_url": image_path,  # Em produção: URL da imagem editada do S3
                "error": None
            }
            
        except Exception as e:
            logger.error(f"Erro ao editar imagem: {str(e)}")
            return {
                "success": False,
                "edited_image_url": None,
                "error": str(e)
            }
    
    def check_api_key(self) -> bool:
        """
        Verifica se a API Key é válida
        
        Returns:
            True se válida, False caso contrário
        """
        try:
            url = f"{self.BASE_URL}/{self.MODEL}:generateContent?key={self.api_key}"
            
            payload = {
                "contents": [
                    {
                        "parts": [
                            {"text": "test"}
                        ]
                    }
                ]
            }
            
            with httpx.Client(timeout=httpx.Timeout(10.0)) as client:
                response = client.post(url, json=payload)
                return 200 <= response.status_code < 400
        
        except Exception as e:
            logger.error(f"Erro ao verificar API Key: {str(e)}")
            return False
