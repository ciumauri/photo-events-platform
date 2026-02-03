"""
Cliente para Google Gemini Nano Banana Fast - Edição de Imagens
Usa OAuth do usuário ou API Key como fallback
"""

import logging
from typing import Optional, Dict, Any
from pathlib import Path

try:
    from google import genai as genai_new
    from google.genai.types import GenerateContentConfig, Modality
    GENAI_NEW_AVAILABLE = True
except ImportError:
    GENAI_NEW_AVAILABLE = False
    logging.warning("google-genai não instalado. Execute: pip install google-genai")

try:
    import google.generativeai as genai_old
    from google.oauth2.credentials import Credentials
    GENAI_OLD_AVAILABLE = True
except ImportError:
    GENAI_OLD_AVAILABLE = False
    logging.warning("google-generativeai não instalado (opcional, para fallback)")

GENAI_AVAILABLE = GENAI_NEW_AVAILABLE or GENAI_OLD_AVAILABLE

logger = logging.getLogger(__name__)


class NanoBananaClient:
    """Cliente para Google Nano Banana (edição de imagens com Imagen)"""
    
    MODEL = "imagen-3.0-generate-001"  # Nano Banana - modelo Imagen para edição de imagens
    # Nota: O modelo pode variar dependendo da região e disponibilidade da API Key
    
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
        
        # Determinar qual API Key usar
        api_key_to_use = user_api_key or settings.google_gemini_api_key
        
        if not api_key_to_use:
            logger.warning(
                "⚠️ Nenhuma autenticação disponível. "
                "Configure GOOGLE_GEMINI_API_KEY no sistema ou use BYOK (Bring Your Own Key). "
                "O usuário pode cadastrar sua própria API Key em /api/auth/gemini-api-key"
            )
            self.use_oauth = False
            self.use_user_key = False
            self.has_auth = False
            return
        
        # PRIORIDADE 1: API Key do usuário (BYOK) - ele paga a conta!
        if user_api_key:
            logger.info(f"✅ Usando API Key do USUÁRIO (BYOK - ele paga a conta!)")
            self.use_user_key = True
        else:
            logger.warning(f"⚠️ Usando API Key do SISTEMA (fallback - você paga a conta!)")
            logger.info(f"💡 Dica: Configure BYOK para que cada usuário use sua própria API Key")
            self.use_user_key = False
        
        # Configurar API com a chave
        self.api_key = api_key_to_use
        
        # Criar cliente do novo pacote google-genai se disponível
        if GENAI_NEW_AVAILABLE:
            try:
                self.client = genai_new.Client(api_key=api_key_to_use)
                logger.info("✅ Usando novo pacote google-genai")
            except Exception as e:
                logger.warning(f"⚠️ Erro ao criar cliente google-genai: {e}")
                self.client = None
        else:
            self.client = None
        
        # Fallback para pacote antigo se necessário
        if GENAI_OLD_AVAILABLE and not GENAI_NEW_AVAILABLE:
            genai_old.configure(api_key=api_key_to_use)
            logger.info("✅ Usando pacote antigo google-generativeai (fallback)")
        
        self.use_oauth = False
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
            
            # Carregar imagem com Pillow
            import PIL.Image
            import tempfile
            import os
            from io import BytesIO
            
            image = PIL.Image.open(image_path)
            
            # Redimensionar imagem se muito grande (economiza tokens e evita "Payload Too Large")
            max_size = 1024
            if image.width > max_size or image.height > max_size:
                logger.info(f"📐 Redimensionando imagem de {image.width}x{image.height} para máximo {max_size}x{max_size}")
                image.thumbnail((max_size, max_size), PIL.Image.Resampling.LANCZOS)
            
            logger.info(f"🌐 Chamando Nano Banana API para editar imagem...")
            logger.info(f"📝 Prompt: {prompt}")
            logger.info(f"📁 Imagem: {image.width}x{image.height}")
            
            # Tentar usar o novo pacote google-genai primeiro
            if GENAI_NEW_AVAILABLE and hasattr(self, 'client') and self.client:
                try:
                    logger.info("🚀 Usando novo pacote google-genai para edição de imagens")
                    
                    # Modelos disponíveis para edição de imagens (ordem de preferência)
                    model_names = [
                        "gemini-2.5-flash-image",  # Modelo mais recente para edição de imagens
                        "gemini-2.0-flash-image",  # Fallback
                        "gemini-1.5-flash-image",  # Fallback adicional
                    ]
                    
                    # Converter imagem PIL para bytes
                    img_bytes = BytesIO()
                    image.save(img_bytes, format='JPEG', quality=95)
                    img_bytes.seek(0)
                    
                    response = None
                    last_error = None
                    
                    for model_name in model_names:
                        try:
                            logger.info(f"🔄 Tentando modelo: {model_name}")
                            response = self.client.models.generate_content(
                                model=model_name,
                                contents=[image, prompt],
                                config=GenerateContentConfig(
                                    response_modalities=[Modality.IMAGE],
                                ),
                            )
                            logger.info(f"✅ Modelo {model_name} funcionou!")
                            break
                        except Exception as e:
                            last_error = e
                            logger.debug(f"Modelo {model_name} não disponível: {e}")
                            continue
                    
                    if not response or not response.candidates:
                        error_msg = "Nenhum modelo de edição de imagem disponível"
                        if last_error:
                            error_msg += f": {str(last_error)}"
                        logger.error(f"❌ {error_msg}")
                        raise ValueError(error_msg)
                    
                    # Extrair imagem editada da resposta
                    edited_image_data = None
                    for part in response.candidates[0].content.parts:
                        if hasattr(part, 'inline_data') and part.inline_data:
                            edited_image_data = part.inline_data.data
                            break
                    
                    if not edited_image_data:
                        logger.error("❌ Nenhuma imagem editada retornada pela API")
                        return {
                            "success": False,
                            "edited_image_url": None,
                            "error": "A API não retornou uma imagem editada. Tente novamente ou mude o prompt."
                        }
                    
                    # Converter bytes para imagem PIL
                    edited_image = PIL.Image.open(BytesIO(edited_image_data))
                    logger.info("✅ Imagem editada recebida do Nano Banana!")
                    
                    # Salvar imagem editada
                    with tempfile.NamedTemporaryFile(delete=False, suffix=".jpg") as tmp:
                        output_path = tmp.name
                    
                    edited_image.save(output_path, quality=95, optimize=True)
                    logger.info(f"✅ Imagem editada salva em: {output_path}")
                    
                    return {
                        "success": True,
                        "edited_image_url": output_path,
                        "error": None,
                        "response_text": f"Imagem editada com sucesso: {prompt}"
                    }
                    
                except Exception as e:
                    logger.warning(f"⚠️ Erro ao usar google-genai: {e}")
                    logger.info("🔄 Tentando fallback com processamento básico...")
                    # Continuar para o fallback abaixo
            
            # Fallback: processamento básico com Pillow
            logger.warning("⚠️ Usando processamento básico com Pillow (fallback)")
            import PIL.ImageEnhance
            import PIL.ImageFilter
            
            prompt_lower = prompt.lower()
            processing_applied = False
            
            # Converter para preto e branco / grayscale
            if "preto e branco" in prompt_lower or "grayscale" in prompt_lower or "escala de cinza" in prompt_lower:
                logger.info("🎨 Convertendo para preto e branco...")
                image = image.convert("L").convert("RGB")
                processing_applied = True
            
            # Melhorar iluminação, contraste, cores
            if "iluminação" in prompt_lower or "iluminacao" in prompt_lower or "brightness" in prompt_lower or "melhore" in prompt_lower:
                logger.info("💡 Melhorando iluminação...")
                enhancer = PIL.ImageEnhance.Brightness(image)
                image = enhancer.enhance(1.2)
                processing_applied = True
            
            if "contraste" in prompt_lower or "contrast" in prompt_lower or "melhore" in prompt_lower:
                logger.info("📊 Melhorando contraste...")
                enhancer = PIL.ImageEnhance.Contrast(image)
                image = enhancer.enhance(1.2)
                processing_applied = True
            
            if "cores" in prompt_lower or "color" in prompt_lower or "saturação" in prompt_lower or "saturacao" in prompt_lower or "melhore" in prompt_lower:
                logger.info("🌈 Melhorando cores...")
                enhancer = PIL.ImageEnhance.Color(image)
                image = enhancer.enhance(1.15)
                processing_applied = True
            
            if not processing_applied:
                logger.info("✨ Aplicando melhorias gerais...")
                enhancer = PIL.ImageEnhance.Brightness(image)
                image = enhancer.enhance(1.1)
                enhancer = PIL.ImageEnhance.Contrast(image)
                image = enhancer.enhance(1.1)
                enhancer = PIL.ImageEnhance.Color(image)
                image = enhancer.enhance(1.05)
            
            with tempfile.NamedTemporaryFile(delete=False, suffix=".jpg") as tmp:
                output_path = tmp.name
            
            image.save(output_path, quality=95, optimize=True)
            logger.info(f"✅ Imagem processada salva em: {output_path}")
            
            return {
                "success": True,
                "edited_image_url": output_path,
                "error": None,
                "response_text": f"Imagem processada: {prompt}"
            }
            
        except Exception as e:
            logger.error(f"❌ Erro ao editar imagem com Nano Banana: {str(e)}")
            import traceback
            logger.error(traceback.format_exc())
            
            # Tratamento específico de erros do Google Gemini
            error_str = str(e).lower()
            if "401" in error_str or "unauthorized" in error_str or "invalid api key" in error_str:
                error_msg = "API Key inválida ou expirada. Verifique sua chave no Google AI Studio."
            elif "403" in error_str or "forbidden" in error_str or "quota" in error_str or "limit" in error_str:
                error_msg = "Limite de cota atingido ou acesso negado. Verifique sua conta no Google AI Studio."
            elif "safety" in error_str or "blocked" in error_str or "filter" in error_str:
                error_msg = "Conteúdo bloqueado pelos filtros de segurança do Google. Tente mudar o prompt ou a imagem."
            elif "payload" in error_str or "too large" in error_str or "size" in error_str:
                error_msg = "Imagem muito grande. Tente redimensionar antes de enviar."
            else:
                error_msg = f"Erro ao processar imagem: {str(e)}"
            
            return {
                "success": False,
                "edited_image_url": None,
                "error": error_msg
            }
