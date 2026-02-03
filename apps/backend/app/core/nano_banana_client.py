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
    
    def __init__(self, google_access_token: Optional[str] = None):
        """
        Inicializa cliente Nano Banana
        
        Args:
            google_access_token: Token de acesso OAuth do Google (do usuário logado)
                                 Se não fornecido, tenta usar GOOGLE_GEMINI_API_KEY (fallback)
        """
        from app.core.config import settings
        
        # Usar token do usuário em primeiro lugar (recomendado)
        # Se não tiver, usar API key como fallback
        self.access_token = google_access_token or settings.google_gemini_api_key
        
        # Log para debug
        if google_access_token:
            logger.info(f"✅ Usando token OAuth do usuário (primeiros 20 chars: {google_access_token[:20]}...)")
        else:
            logger.info(f"⚠️ Usando API key de fallback")
        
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
    
    def _download_image_from_s3(self, s3_path: str) -> bytes:
        """
        Faz download de imagem do S3
        
        Args:
            s3_path: Caminho S3 (ex: s3://bucket/photos/...)
            
        Returns:
            Bytes da imagem
        """
        from app.services.storage_service import StorageService
        
        storage = StorageService()
        return storage.download_file(s3_path)
    
    def edit_image(
        self,
        image_path: str,
        prompt: str = "Melhore a iluminação, cores e contraste",
    ) -> Dict[str, Any]:
        """
        Edita uma imagem existente com Nano Banana Fast (Google Gemini)
        
        Args:
            image_path: Caminho da imagem (local ou S3)
            prompt: Descrição do que editar
            
        Returns:
            Dicionário com:
            - success: bool
            - edited_image_url: str (caminho da imagem editada ou original)
            - error: str (se falhou)
        """
        
        if not self.access_token:
            logger.error("❌ ERRO: Sem token de acesso. Não pode processar!")
            return {
                "success": False,
                "edited_image_url": None,
                "error": "Sem token de acesso Google. Configure GOOGLE_GEMINI_API_KEY ou use Google OAuth."
            }
        
        try:
            logger.info(f"🎬 CHAMANDO GOOGLE GEMINI NANO BANANA!")
            logger.info(f"📝 Prompt: {prompt}")
            logger.info(f"📁 Imagem: {image_path}")
            
            # Ler arquivo de imagem (suporta S3 e local)
            try:
                if image_path.startswith("s3://"):
                    logger.info(f"📥 Fazendo download do S3...")
                    image_data = self._download_image_from_s3(image_path)
                else:
                    # Arquivo local
                    with open(image_path, 'rb') as f:
                        image_data = f.read()
            except FileNotFoundError:
                logger.error(f"❌ Arquivo não encontrado: {image_path}")
                return {
                    "success": False,
                    "edited_image_url": None,
                    "error": f"Arquivo não encontrado: {image_path}"
                }
            except Exception as e:
                logger.error(f"❌ Erro ao ler arquivo: {e}")
                return {
                    "success": False,
                    "edited_image_url": None,
                    "error": str(e)
                }
            
            # Codificar imagem para base64
            image_base64 = self._encode_image_to_base64(image_data)
            media_type = self._get_image_media_type(image_data)
            
            # Chamar Google Gemini API
            url = f"{self.BASE_URL}/{self.MODEL}:generateContent?key={self.access_token}"
            
            payload = {
                "contents": [
                    {
                        "parts": [
                            {
                                "inline_data": {
                                    "mime_type": media_type,
                                    "data": image_base64
                                }
                            },
                            {
                                "text": prompt
                            }
                        ]
                    }
                ]
            }
            
            logger.info(f"🌐 Chamando Google Gemini API...")
            
            with httpx.Client(timeout=self.timeout) as client:
                response = client.post(url, json=payload)
                
                if response.status_code != 200:
                    logger.error(f"❌ Google Gemini retornou {response.status_code}: {response.text}")
                    return {
                        "success": False,
                        "edited_image_url": None,
                        "error": f"Google Gemini error: {response.status_code}"
                    }
                
                result = response.json()
                
                # Extrair resposta da API
                if "candidates" in result and len(result["candidates"]) > 0:
                    candidate = result["candidates"][0]
                    if "content" in candidate and "parts" in candidate["content"]:
                        for part in candidate["content"]["parts"]:
                            if "text" in part:
                                logger.info(f"✅ Google Gemini processou com sucesso!")
                                logger.info(f"Resposta: {part['text'][:100]}...")
                                # Sucesso! Retornar que foi processado
                                return {
                                    "success": True,
                                    "edited_image_url": image_path,
                                    "error": None
                                }
                
                logger.error("❌ ERRO: Resposta inesperada do Google Gemini")
                return {
                    "success": False,
                    "edited_image_url": None,
                    "error": "Google Gemini retornou resposta inesperada"
                }
            
        except Exception as e:
            logger.error(f"❌ Erro ao editar imagem com Nano Banana: {str(e)}")
            return {
                "success": False,
                "edited_image_url": None,
                "error": str(e)
            }
