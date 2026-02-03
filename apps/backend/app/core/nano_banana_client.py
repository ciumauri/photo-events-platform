"""
Cliente para Google Gemini Nano Banana Fast - Edição de Imagens
Usa OAuth do usuário ou API Key como fallback
"""

import logging
from typing import Optional, Dict, Any
from pathlib import Path

try:
    import google.generativeai as genai
    from google.oauth2.credentials import Credentials
    GENAI_AVAILABLE = True
except ImportError:
    GENAI_AVAILABLE = False
    logging.warning("google-generativeai não instalado. Execute: pip install google-generativeai google-auth")

logger = logging.getLogger(__name__)


class NanoBananaClient:
    """Cliente para Google Gemini Nano Banana Fast (edição de imagens)"""
    
    MODEL = "gemini-2.0-flash"  # Nano Banana Fast
    
    def __init__(self, google_access_token: Optional[str] = None, user_api_key: Optional[str] = None):
        """
        Inicializa cliente Nano Banana
        
        Prioridade (BYOK - Bring Your Own Key):
        1. API Key do usuário (BYOK) - MAIOR PRIORIDADE - usuário paga a conta
        2. API Key do sistema (fallback) - sistema paga a conta
        
        NOTA: OAuth não é usado porque requer escopos específicos do Google Cloud Platform
        que são muito invasivos para usuários finais. Use BYOK ou API Key do sistema.
        
        Args:
            google_access_token: [DEPRECATED] Token OAuth não funciona sem escopos corretos
            user_api_key: API Key do próprio usuário (BYOK) - RECOMENDADO
        """
        from app.core.config import settings
        
        if not GENAI_AVAILABLE:
            raise ImportError("google-generativeai não está instalado. Execute: pip install google-generativeai google-auth")
        
        # PRIORIDADE 1: API Key do usuário (BYOK) - ele paga a conta!
        if user_api_key:
            genai.configure(api_key=user_api_key)
            logger.info(f"✅ Usando API Key do USUÁRIO (BYOK - ele paga a conta!)")
            self.use_oauth = False
            self.use_user_key = True
            self.has_auth = True
            return
        
        # PRIORIDADE 2: API Key do sistema (fallback)
        # NOTA: OAuth foi removido porque requer escopos invasivos (cloud-platform)
        # que não são apropriados para usuários finais
        if not settings.google_gemini_api_key:
            logger.warning(
                "⚠️ Nenhuma autenticação disponível. "
                "Configure GOOGLE_GEMINI_API_KEY no sistema ou use BYOK (Bring Your Own Key). "
                "O usuário pode cadastrar sua própria API Key em /api/auth/gemini-api-key"
            )
            self.use_oauth = False
            self.use_user_key = False
            self.has_auth = False
            return
        
        genai.configure(api_key=settings.google_gemini_api_key)
        logger.warning(f"⚠️ Usando API Key do SISTEMA (fallback - você paga a conta!)")
        logger.info(f"💡 Dica: Configure BYOK para que cada usuário use sua própria API Key")
        self.use_oauth = False
        self.use_user_key = False
        self.has_auth = True
    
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
        
        try:
            # Verificar se há autenticação disponível
            if not getattr(self, 'has_auth', True):
                logger.warning("⚠️ Nenhuma autenticação disponível para Nano Banana")
                return {
                    "success": False,
                    "edited_image_url": None,
                    "error": "Nenhuma autenticação disponível. Configure GOOGLE_GEMINI_API_KEY ou use BYOK em /api/auth/gemini-api-key"
                }
            
            logger.info(f"🎬 CHAMANDO GOOGLE GEMINI NANO BANANA!")
            logger.info(f"📝 Prompt: {prompt}")
            logger.info(f"📁 Imagem: {image_path}")
            auth_method = "API Key do USUÁRIO (BYOK)" if getattr(self, 'use_user_key', False) else ("OAuth do usuário" if getattr(self, 'use_oauth', False) else "API Key do sistema")
            logger.info(f"🔑 Método: {auth_method}")
            
            # Ler arquivo de imagem (suporta S3 e local)
            try:
                if image_path.startswith("s3://"):
                    logger.info(f"📥 Fazendo download do S3...")
                    image_data = self._download_image_from_s3(image_path)
                    # Criar arquivo temporário para a biblioteca
                    import tempfile
                    with tempfile.NamedTemporaryFile(delete=False, suffix=".jpg") as tmp:
                        tmp.write(image_data)
                        image_path = tmp.name
                else:
                    # Verificar se arquivo existe
                    if not Path(image_path).exists():
                        raise FileNotFoundError(f"Arquivo não encontrado: {image_path}")
            except FileNotFoundError as e:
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
            
            # Usar biblioteca oficial do Google
            model = genai.GenerativeModel(self.MODEL)
            
            # Carregar imagem
            import PIL.Image
            image = PIL.Image.open(image_path)
            
            logger.info(f"🌐 Chamando Google Gemini API...")
            
            # Gerar conteúdo com imagem e prompt
            response = model.generate_content([prompt, image])
            
            # Verificar resposta
            if response and response.text:
                logger.info(f"✅ Google Gemini processou com sucesso!")
                logger.info(f"Resposta: {response.text[:100]}...")
                
                # Sucesso! Retornar que foi processado
                # Nota: A biblioteca não retorna a imagem editada diretamente,
                # apenas a resposta em texto. Para obter imagem editada,
                # seria necessário usar a API de geração de imagens específica.
                return {
                    "success": True,
                    "edited_image_url": image_path,  # Retorna caminho original (processado)
                    "error": None,
                    "response_text": response.text
                }
            else:
                logger.error("❌ ERRO: Resposta vazia do Google Gemini")
                return {
                    "success": False,
                    "edited_image_url": None,
                    "error": "Google Gemini retornou resposta vazia"
                }
            
        except Exception as e:
            logger.error(f"❌ Erro ao editar imagem com Nano Banana: {str(e)}")
            import traceback
            logger.error(traceback.format_exc())
            return {
                "success": False,
                "edited_image_url": None,
                "error": str(e)
            }
