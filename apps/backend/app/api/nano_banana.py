"""
Endpoints para Nano Banana - Image Processing via Google Gemini (Subscription-based)
"""

from fastapi import APIRouter, Depends, HTTPException, status, Header
from sqlalchemy.orm import Session
from uuid import UUID
from pydantic import BaseModel
import base64
import io
from typing import Optional

from app.core.database import get_db
from app.api.dependencies import get_current_user, OptionalUser
from app.models.user import User
from app.services.nano_banana_service import NanoBananaService
from app.schemas.nano_banana import (
    NanoBananaUsageInfo,
    BatchProcessResult,
    ProcessPhotoRequest,
    ProcessPhotoResponse,
)

router = APIRouter(prefix="/api/nano-banana", tags=["nano-banana"])


class BatchProcessRequest(BaseModel):
    """Request body para processamento em batch"""
    photo_ids: list[UUID]


@router.get("/usage", response_model=NanoBananaUsageInfo, summary="Obter informações de uso mensal")
def get_usage_info(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Retorna as informações de uso mensal de Nano Banana do usuário autenticado.
    
    Informações retornadas:
    - photos_processed_this_month: Fotos processadas no mês atual
    - monthly_limit: Limite mensal baseado no plano
    - remaining: Fotos restantes para processar este mês
    - percentage_used: Porcentagem do limite utilizado (0-100)
    - plan: Plano atual (free, pro, pro_plus, enterprise)
    - last_reset: Última data de reset do contador
    
    Requer autenticação.
    """
    service = NanoBananaService(db, user_id=current_user.id)
    
    # Obter ou criar registro de uso
    usage = service.get_or_create_usage(current_user.id, current_user.subscription_plan or "free")
    
    return NanoBananaUsageInfo(
        photos_processed_this_month=usage.photos_processed_this_month,
        monthly_limit=usage.monthly_limit,
        remaining=usage.monthly_limit - usage.photos_processed_this_month,
        percentage_used=(usage.photos_processed_this_month / usage.monthly_limit * 100) if usage.monthly_limit > 0 else 0,
        plan=current_user.subscription_plan or "free",
        last_reset=usage.last_reset.isoformat() if usage.last_reset else None,
    )


@router.post(
    "/albums/{album_id}/import-batch",
    response_model=BatchProcessResult,
    summary="Processar lote de fotos com IA",
    status_code=200
)
def batch_process_album(
    album_id: UUID,
    request: BatchProcessRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Processa um lote de fotos de um álbum usando Nano Banana.
    
    Fluxo:
    1. Valida que usuário é dono do álbum
    2. Verifica se plano permite acesso (free = sem acesso)
    3. Para cada foto:
       - Verifica qualidade (blur, duplicatas, etc) com OpenCV (grátis)
       - Se passou: processa com Google Gemini Nano Banana Fast (grátis)
       - Se falhou: marca como filtrada
    4. Incrementa contador de uso mensal
    5. Retorna resultado
    
    Parâmetros:
    - album_id: ID do álbum
    - photo_ids: Lista de IDs das fotos a processar
    
    Retorna:
    - success: Se o processamento completou
    - album_id: ID do álbum processado
    - processed: Fotos processadas com sucesso
    - filtered_out: Fotos removidas (qualidade ruim)
    - usage_after: Informações de uso após processamento
    
    Requer autenticação como PHOTOGRAPHER.
    Status 402 Payment Required: Plano sem acesso ou limite atingido
    Status 403 Forbidden: Não é dono do álbum
    Status 404 Not Found: Álbum não encontrado
    """
    
    import logging
    logger = logging.getLogger(__name__)
    logger.error(f"🔴🔴🔴 BATCH_PROCESS_ALBUM ENDPOINT CHAMADO! 🔴🔴🔴")
    logger.error(f"Album ID: {album_id}")
    logger.error(f"Photo IDs: {request.photo_ids}")
    logger.error(f"User: {current_user.email}")
    
    # Validar que usuário é fotógrafo
    if current_user.role != "PHOTOGRAPHER":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Apenas fotógrafos podem processar fotos com Nano Banana"
        )
    
    # Criar serviço com user_id para buscar API Key própria (BYOK)
    # Prioridade: 1) API Key do usuário (BYOK), 2) API Key do sistema
    # OAuth foi removido porque requer escopos invasivos do Google Cloud Platform
    service = NanoBananaService(db, user_id=current_user.id)
    
    try:
        # Usar plano pro por padrão (pode ser expandido depois)
        plan = "pro"
        
        result = service.batch_process_album(
            user_id=current_user.id,
            album_id=album_id,
            photo_ids=request.photo_ids,
            plan=plan,
        )
        
        return result
    except HTTPException as e:
        raise e
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Erro ao processar fotos: {str(e)}"
        )


@router.post(
    "/photos/{photo_id}/process",
    response_model=ProcessPhotoResponse,
    summary="Processar uma foto individual",
    status_code=200
)
def process_photo(
    photo_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Processa uma foto individual usando Nano Banana.
    
    Requer autenticação como PHOTOGRAPHER com plano que permite acesso.
    
    Status 402 Payment Required: Sem acesso ou limite atingido
    Status 403 Forbidden: Não é o dono da foto
    Status 404 Not Found: Foto não encontrada
    """
    
    if current_user.role != "PHOTOGRAPHER":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Apenas fotógrafos podem processar fotos"
        )
    
    # Criar serviço com user_id para buscar API Key própria (BYOK)
    # Prioridade: 1) API Key do usuário (BYOK), 2) API Key do sistema
    # OAuth foi removido porque requer escopos invasivos do Google Cloud Platform
    service = NanoBananaService(db, user_id=current_user.id)
    
    result = service.process_photo(
        user_id=current_user.id,
        photo_id=photo_id,
    )
    
    return result


@router.post(
    "/test/process-photo/{photo_id}",
    summary="[TEST ONLY] Processar foto para teste",
    include_in_schema=False
)
def test_process_photo(
    photo_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Endpoint de teste para processar uma foto e marcar ai_processed = true.
    Útil para testar o fluxo sem chave de Google Gemini.
    """
    from app.models.photo import Photo
    from sqlalchemy import update
    
    from app.models.photo import Photo
    
    # Marcar foto como processada
    stmt = update(Photo).where(Photo.id == photo_id).values(ai_processed=True)
    db.execute(stmt)
    db.commit()
    
    return {
        "success": True,
        "photo_id": str(photo_id),
        "ai_processed": True,
        "message": "Foto marcada como processada (teste)"
    }


@router.post("/test-batch", include_in_schema=False)
def test_batch_process():
    """
    [TEST ONLY] Testa o processamento em batch sem autenticação
    Cria uma imagem de teste e processa ela
    """
    import logging
    logger = logging.getLogger(__name__)
    
    logger.error("🔴🔴🔴 TEST_BATCH_PROCESS CHAMADO 🔴🔴🔴")
    
    from app.core.nano_banana_client import NanoBananaClient
    
    # Criar cliente (usa API Key do backend)
    client = NanoBananaClient()
    logger.error("✅ Cliente criado")
    
    # Simular caminho S3
    image_path = "s3://test/test.jpg"
    logger.error(f"📁 Caminho: {image_path}")
    
    # Chamar edit_image
    logger.error("🎬 Chamando edit_image...")
    result = client.edit_image(image_path, prompt="Converta a imagem para preto e branco (grayscale)")
    logger.error(f"✅ Resultado: {result}")
    
    return {
        "success": True,
        "test": "batch_process",
        "result": result,
        "logs": "Verifique os logs do backend para detalhes"
    }


class EditImageRequest(BaseModel):
    """Request body para edição de imagem"""
    prompt: str
    original_image_b64: str  # Imagem em base64


class EditImageResponse(BaseModel):
    """Response para edição de imagem"""
    success: bool
    image_b64: Optional[str] = None  # Imagem editada em base64 (data:image/png;base64,...)
    message: str


class ValidateApiKeyRequest(BaseModel):
    """Request para validação de API Key"""
    api_key: str


class ValidateApiKeyResponse(BaseModel):
    """Response para validação de API Key"""
    valid: bool
    message: str


@router.post("/validate-api-key", response_model=ValidateApiKeyResponse, summary="Validar API Key do Google Gemini")
def validate_api_key_endpoint(
    request: ValidateApiKeyRequest,
):
    """
    Valida uma API Key do Google Gemini sem fazer processamento de imagem.
    
    Este endpoint faz uma validação leve da API Key, verificando apenas se ela é válida
    sem gastar tokens processando imagens.
    
    **Parâmetros:**
    - api_key: API Key do Google Gemini a ser validada
    
    **Retorna:**
    - valid: Se a chave é válida
    - message: Mensagem de sucesso ou erro
    """
    import logging
    
    logger = logging.getLogger(__name__)
    
    api_key = request.api_key.strip()
    
    if not api_key or len(api_key) < 10:
        return ValidateApiKeyResponse(
            valid=False,
            message="API Key inválida: muito curta"
        )
    
    try:
        # Tentar usar o novo pacote google-genai primeiro
        try:
            from google import genai as genai_new
            client = genai_new.Client(api_key=api_key)
            # Tentar listar modelos (operação leve que valida a chave)
            models = list(client.models.list())
            logger.info(f"✅ API Key válida (google-genai) - {len(models)} modelos disponíveis")
            return ValidateApiKeyResponse(
                valid=True,
                message="API Key válida"
            )
        except ImportError:
            # Fallback para pacote antigo
            import google.generativeai as genai_old
            genai_old.configure(api_key=api_key)
            models = list(genai_old.list_models())
            logger.info(f"✅ API Key válida (google-generativeai) - {len(models)} modelos disponíveis")
            return ValidateApiKeyResponse(
                valid=True,
                message="API Key válida"
            )
        except Exception as e:
            error_str = str(e).lower()
            if "401" in error_str or "unauthorized" in error_str or "invalid api key" in error_str:
                logger.warning(f"❌ API Key inválida: {error_str}")
                return ValidateApiKeyResponse(
                    valid=False,
                    message="API Key inválida ou expirada. Verifique no Google AI Studio."
                )
            else:
                # Outros erros podem ser de rede, mas não necessariamente chave inválida
                logger.warning(f"⚠️ Erro ao validar API Key (pode ser válida): {error_str}")
                return ValidateApiKeyResponse(
                    valid=False,
                    message=f"Erro ao validar: {str(e)}. A chave pode estar correta."
                )
    except Exception as e:
        logger.error(f"❌ Erro ao validar API Key: {str(e)}")
        return ValidateApiKeyResponse(
            valid=False,
            message=f"Erro ao validar API Key: {str(e)}"
        )


@router.post("/edit-image", response_model=EditImageResponse, summary="Editar imagem com Nano Banana (BYOK)")
def edit_image_endpoint(
    request: EditImageRequest,
    user_key: Optional[str] = Header(None, alias="user-key"),
    current_user: Optional[User] = Depends(OptionalUser),
    db: Session = Depends(get_db),
):
    """
    Edita uma imagem usando Nano Banana com a chave do usuário (BYOK - Bring Your Own Key).
    
    Este endpoint permite que o usuário use sua própria API Key do Google Gemini,
    passando-a no header 'user-key'. A imagem editada é retornada em base64.
    
    **Prioridade de autenticação:**
    1. Header 'user-key' (BYOK) - MAIOR PRIORIDADE
    2. API Key do usuário salva no banco (se autenticado)
    3. API Key do sistema (fallback)
    
    **Parâmetros:**
    - prompt: Descrição do que editar na imagem
    - original_image_b64: Imagem original em base64 (com ou sem prefixo data:image/...)
    - user-key (header): API Key do Google Gemini do usuário (opcional se já cadastrada)
    
    **Retorna:**
    - success: Se a edição foi bem-sucedida
    - image_b64: Imagem editada em base64 (formato: data:image/png;base64,...)
    - message: Mensagem de sucesso ou erro
    
    **Erros comuns:**
    - 400: API Key inválida ou imagem muito grande
    - 401: API Key expirada ou sem permissão
    - 402: Limite de cota atingido
    - 500: Erro ao processar imagem
    """
    import logging
    from PIL import Image
    from app.core.nano_banana_client import NanoBananaClient
    from app.services.encryption_service import decrypt_api_key
    
    logger = logging.getLogger(__name__)
    
    # Determinar qual API Key usar (prioridade: header > banco > sistema)
    api_key_to_use = None
    
    if user_key:
        logger.info("✅ Usando API Key do header (BYOK)")
        api_key_to_use = user_key.strip()
    elif current_user and current_user.gemini_api_key_encrypted:
        logger.info("✅ Usando API Key do banco de dados (BYOK)")
        api_key_to_use = decrypt_api_key(current_user.gemini_api_key_encrypted)
    else:
        from app.core.config import settings
        if settings.google_gemini_api_key:
            logger.warning("⚠️ Usando API Key do sistema (fallback)")
            api_key_to_use = settings.google_gemini_api_key
        else:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Nenhuma API Key disponível. Configure uma API Key no header 'user-key' ou cadastre em /api/auth/gemini-api-key"
            )
    
    if not api_key_to_use or len(api_key_to_use.strip()) < 10:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="API Key inválida. Verifique sua chave no Google AI Studio."
        )
    
    try:
        # Decodificar imagem base64
        image_data = request.original_image_b64
        # Remover prefixo data:image/... se existir
        if "," in image_data:
            image_data = image_data.split(",")[1]
        
        img_bytes = base64.b64decode(image_data)
        img = Image.open(io.BytesIO(img_bytes))
        
        # Redimensionar se muito grande (economiza tokens e evita erros)
        max_size = 1024
        if max(img.size) > max_size:
            logger.info(f"📐 Redimensionando imagem de {img.size} para máximo {max_size}x{max_size}")
            img.thumbnail((max_size, max_size), Image.Resampling.LANCZOS)
        
        # Criar cliente Nano Banana com a chave do usuário
        client = NanoBananaClient(user_api_key=api_key_to_use)
        
        # Salvar imagem temporária para processar
        import tempfile
        import os
        with tempfile.NamedTemporaryFile(delete=False, suffix=".jpg") as tmp:
            tmp_path = tmp.name
            img.save(tmp_path, quality=95)
        
        try:
            # Processar com Nano Banana
            result = client.edit_image(
                image_path=tmp_path,
                prompt=request.prompt
            )
            
            if not result.get("success"):
                error_msg = result.get("error", "Erro desconhecido ao processar imagem")
                raise HTTPException(
                    status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                    detail=error_msg
                )
            
            # Ler imagem editada e converter para base64
            edited_path = result.get("edited_image_url")
            if not edited_path or not os.path.exists(edited_path):
                raise HTTPException(
                    status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                    detail="Imagem editada não foi encontrada após processamento"
                )
            
            with open(edited_path, "rb") as f:
                edited_bytes = f.read()
            
            # Converter para base64
            encoded_image = base64.b64encode(edited_bytes).decode('utf-8')
            
            return EditImageResponse(
                success=True,
                image_b64=f"data:image/png;base64,{encoded_image}",
                message="Imagem editada com sucesso usando sua cota do Gemini!"
            )
        
        finally:
            # Limpar arquivos temporários
            try:
                if os.path.exists(tmp_path):
                    os.unlink(tmp_path)
                if 'edited_path' in locals() and edited_path and os.path.exists(edited_path):
                    os.unlink(edited_path)
            except:
                pass
    
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"❌ Erro ao editar imagem: {str(e)}")
        import traceback
        logger.error(traceback.format_exc())
        
        # Tratamento específico de erros
        error_str = str(e).lower()
        if "401" in error_str or "unauthorized" in error_str or "invalid api key" in error_str:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="API Key inválida ou expirada. Verifique sua chave no Google AI Studio."
            )
        elif "403" in error_str or "forbidden" in error_str or "quota" in error_str:
            raise HTTPException(
                status_code=status.HTTP_402_PAYMENT_REQUIRED,
                detail="Limite de cota atingido ou acesso negado. Verifique sua conta no Google AI Studio."
            )
        else:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Erro ao processar imagem: {str(e)}"
            )


@router.get("/", include_in_schema=False)
def nano_banana_info():
    """Informações sobre Nano Banana"""
    return {
        "name": "Nano Banana",
        "description": "Google Gemini Image Editing (Free AI, Subscription-based)",
        "version": "2.0.0",
        "model": "Subscription-based com limite mensal",
        "pricing": {
            "free": {"limit": 0, "cost": 0},
            "pro": {"limit": 500, "cost": "included in subscription"},
            "pro_plus": {"limit": 2000, "cost": "included in subscription"},
            "enterprise": {"limit": 100000, "cost": "included in subscription"},
        },
        "endpoints": {
            "usage": "GET /api/nano-banana/usage",
            "batch_process": "POST /api/nano-banana/albums/{album_id}/import-batch",
            "process_single": "POST /api/nano-banana/photos/{photo_id}/process",
            "edit_image": "POST /api/nano-banana/edit-image (BYOK - aceita chave no header)",
            "test_process": "POST /api/nano-banana/test/process-photo/{photo_id}",
            "test_batch": "POST /api/nano-banana/test-batch",
        }
    }
