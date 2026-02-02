"""
Cliente para Google Gemini API (Nano Banana Image Processing)
"""

import logging
import base64
import io
from typing import Optional, Dict, Any
from pathlib import Path

import httpx
from app.core.config import settings

logger = logging.getLogger(__name__)


class GoogleGeminiClient:
    """Cliente para processar imagens com Google Gemini (Nano Banana)"""
    
    BASE_URL = "https://generativelanguage.googleapis.com/v1beta/models"
    MODEL = "gemini-2.0-flash"  # ou gemini-pro-vision
    
    def __init__(self, api_key: Optional[str] = None):
        """
        Inicializa cliente Gemini
        
        Args:
            api_key: Google Gemini API Key (usa settings se não fornecido)
        """
        self.api_key = api_key or settings.google_gemini_api_key
        
        if not self.api_key:
            raise ValueError("GOOGLE_GEMINI_API_KEY não configurada")
        
        self.timeout = httpx.Timeout(60.0)  # 60 segundos de timeout
    
    def _encode_image_to_base64(self, image_data: bytes) -> str:
        """Codifica dados de imagem para base64"""
        return base64.standard_b64encode(image_data).decode("utf-8")
    
    def _get_image_media_type(self, image_data: bytes) -> str:
        """Detecta tipo de mídia da imagem"""
        # Detectar tipo por magic bytes
        if image_data.startswith(b'\xff\xd8\xff'):
            return "image/jpeg"
        elif image_data.startswith(b'\x89PNG'):
            return "image/png"
        elif image_data.startswith(b'RIFF') and b'WEBP' in image_data[:12]:
            return "image/webp"
        else:
            # Padrão: JPEG
            return "image/jpeg"
    
    def process_image(
        self,
        image_data: bytes,
        prompt: str,
        style: Optional[str] = None,
        advanced_options: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        """
        Processa uma imagem com Nano Banana Pro
        
        Args:
            image_data: Dados binários da imagem
            prompt: Descrição do que fazer com a imagem
            style: Estilo a aplicar (opcional)
            advanced_options: Opções avançadas (opcional)
            
        Returns:
            Dicionário com:
            - result: Descrição do resultado
            - tokens_used: Tokens utilizados
            - error: Erro se houver (None se sucesso)
            
        Raises:
            ValueError: Se image_data for vazio
            httpx.RequestError: Se falhar a requisição à API
        """
        
        if not image_data:
            raise ValueError("image_data não pode ser vazio")
        
        # Construir prompt com instruções de estilo
        full_prompt = prompt
        if style:
            full_prompt = f"{prompt}\n\nEstilo desejado: {style}"
        
        if advanced_options:
            full_prompt += "\n\nOpções avançadas:"
            for key, value in advanced_options.items():
                full_prompt += f"\n- {key}: {value}"
        
        logger.info(f"Processando imagem com Nano Banana. Prompt: {prompt[:100]}...")
        
        try:
            # Preparar requisição
            image_base64 = self._encode_image_to_base64(image_data)
            media_type = self._get_image_media_type(image_data)
            
            url = f"{self.BASE_URL}/{self.MODEL}:generateContent?key={self.api_key}"
            
            payload = {
                "contents": [
                    {
                        "parts": [
                            {
                                "text": full_prompt
                            },
                            {
                                "inline_data": {
                                    "mime_type": media_type,
                                    "data": image_base64
                                }
                            }
                        ]
                    }
                ],
                "generationConfig": {
                    "temperature": 0.7,
                    "maxOutputTokens": 1024,
                }
            }
            
            # Fazer requisição
            with httpx.Client(timeout=self.timeout) as client:
                response = client.post(url, json=payload)
                response.raise_for_status()
            
            result = response.json()
            
            # Extrair resultado
            if "candidates" not in result or not result["candidates"]:
                return {
                    "result": None,
                    "tokens_used": 0,
                    "error": "Nenhum resultado retornado da API"
                }
            
            candidate = result["candidates"][0]
            
            # Verificar se há contenção (rejeição de conteúdo)
            if candidate.get("finishReason") == "SAFETY":
                return {
                    "result": None,
                    "tokens_used": 0,
                    "error": "Imagem rejeitada por questões de segurança"
                }
            
            # Extrair texto da resposta
            content_text = None
            if "content" in candidate and "parts" in candidate["content"]:
                for part in candidate["content"]["parts"]:
                    if "text" in part:
                        content_text = part["text"]
                        break
            
            # Calcular tokens usados
            usage = result.get("usageMetadata", {})
            tokens_used = usage.get("totalTokens", 0)
            
            logger.info(f"Processamento bem-sucedido. Tokens: {tokens_used}")
            
            return {
                "result": content_text,
                "tokens_used": tokens_used,
                "error": None
            }
        
        except httpx.HTTPError as e:
            error_msg = f"Erro HTTP na API Gemini: {str(e)}"
            logger.error(error_msg)
            return {
                "result": None,
                "tokens_used": 0,
                "error": error_msg
            }
        
        except Exception as e:
            error_msg = f"Erro ao processar imagem: {str(e)}"
            logger.error(error_msg)
            return {
                "result": None,
                "tokens_used": 0,
                "error": error_msg
            }
    
    def estimate_tokens(self, prompt: str, image_data: Optional[bytes] = None) -> int:
        """
        Estima tokens necessários para uma requisição
        
        Args:
            prompt: Texto do prompt
            image_data: Dados de imagem (opcional)
            
        Returns:
            Estimativa de tokens
        """
        try:
            url = f"{self.BASE_URL}/{self.MODEL}:countTokens?key={self.api_key}"
            
            payload = {
                "contents": [
                    {
                        "parts": [
                            {"text": prompt}
                        ]
                    }
                ]
            }
            
            # Se tiver imagem, adicionar
            if image_data:
                image_base64 = self._encode_image_to_base64(image_data)
                media_type = self._get_image_media_type(image_data)
                payload["contents"][0]["parts"].append({
                    "inline_data": {
                        "mime_type": media_type,
                        "data": image_base64
                    }
                })
            
            with httpx.Client(timeout=self.timeout) as client:
                response = client.post(url, json=payload)
                response.raise_for_status()
            
            result = response.json()
            tokens = result.get("totalTokens", 0)
            
            logger.debug(f"Estimativa de tokens: {tokens}")
            
            return tokens
        
        except Exception as e:
            logger.warning(f"Erro ao estimar tokens: {str(e)}")
            # Estimativa conservadora: ~750 tokens por imagem
            return 750 if image_data else 100
    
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
                
                # 400 = API Key inválida
                # 200-299 = Válida
                return 200 <= response.status_code < 400
        
        except Exception as e:
            logger.error(f"Erro ao verificar API Key: {str(e)}")
            return False


# Instância global (lazy initialized)
_gemini_client: Optional[GoogleGeminiClient] = None


def get_gemini_client() -> GoogleGeminiClient:
    """
    Obtém instância do cliente Gemini (singleton)
    
    Returns:
        Instância do GoogleGeminiClient
    """
    global _gemini_client
    
    if _gemini_client is None:
        _gemini_client = GoogleGeminiClient()
    
    return _gemini_client
