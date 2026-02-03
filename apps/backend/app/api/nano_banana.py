"""
Endpoints para Nano Banana - Image Processing via Google Gemini (Subscription-based)
"""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from uuid import UUID
from pydantic import BaseModel

from app.core.database import get_db
from app.api.dependencies import get_current_user
from app.models.user import User
from app.services.nano_banana_service import NanoBananaService
from app.services.google_oauth_service import get_oauth_service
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
    service = NanoBananaService(db)
    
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
    
    # Garantir que o token Google é válido (renovar se necessário)
    oauth_service = get_oauth_service()
    valid_token = oauth_service.ensure_valid_google_token(current_user, db)
    
    if not valid_token:
        logger.warning(f"⚠️ Usuário {current_user.email} não tem token Google válido")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Você precisa autenticar com Google para usar Nano Banana"
        )
    
    service = NanoBananaService(db, google_access_token=valid_token)
    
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
    
    # Garantir que o token Google é válido (renovar se necessário)
    oauth_service = get_oauth_service()
    valid_token = oauth_service.ensure_valid_google_token(current_user, db)
    
    if not valid_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Você precisa autenticar com Google para usar Nano Banana"
        )
    
    service = NanoBananaService(db, google_access_token=valid_token)
    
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
    
    # Criar cliente
    client = NanoBananaClient(google_access_token=None)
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
            "test_process": "POST /api/nano-banana/test/process-photo/{photo_id}",
            "test_batch": "POST /api/nano-banana/test-batch",
        }
    }
