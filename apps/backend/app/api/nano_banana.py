"""
Endpoints para Nano Banana - Image Processing via Google Gemini
"""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from uuid import UUID

from app.core.database import get_db
from app.api.dependencies import get_current_user
from app.models.user import User
from app.services.nano_banana_service import NanoBananaService
from app.schemas.nano_banana import (
    NanoBananaRequest,
    QualityCheckResult,
    TokenBalance,
    ProcessingResult,
    NanoBananaTransaction,
    UpgradePlanRequest,
    UpgradePlanResponse,
)

router = APIRouter(prefix="/api/nano-banana", tags=["nano-banana"])


@router.get("/tokens", response_model=TokenBalance, summary="Obter saldo de tokens")
def get_tokens(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Retorna o saldo de tokens Nano Banana do usuário autenticado.
    
    Informações retornadas:
    - balance: Tokens disponíveis
    - plan: Plano atual (free, basic, pro, enterprise)
    - total_used: Total de tokens utilizados
    - monthly_reset_date: Próxima data de reset
    
    Requer autenticação.
    """
    service = NanoBananaService(db)
    balance_info = service.get_balance(current_user.id)
    
    return TokenBalance(
        balance=balance_info["balance"],
        plan=balance_info["plan"],
        total_used=balance_info["total_used"],
        monthly_reset_date=balance_info["last_reset"],
    )


@router.get(
    "/photos/{photo_id}/quality-check",
    response_model=QualityCheckResult,
    summary="Verificar qualidade de foto"
)
def check_photo_quality(
    photo_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Verifica a qualidade da foto antes de processar com Nano Banana.
    
    Realiza validações:
    - Desfoque (Laplacian variance)
    - Duplicatas (Perceptual hash)
    - Resolução mínima (640x480)
    - Tamanho máximo (20MB)
    - Formato (JPEG, PNG, WebP)
    
    Retorna:
    - passed: Se a foto passou em TODAS as verificações
    - can_process: Se pode ser processada com Nano Banana
    - issues: Lista de problemas encontrados
    - recommendation: Recomendação ao usuário
    
    Requer autenticação.
    """
    service = NanoBananaService(db)
    quality_check = service.check_photo_quality(current_user.id, photo_id)
    
    return QualityCheckResult(
        photo_id=photo_id,
        passed=quality_check["passed"],
        issues=quality_check.get("issues", []),
        can_process=quality_check["can_process"],
        recommendation=quality_check.get("recommendation"),
    )


@router.post(
    "/photos/{photo_id}/process",
    response_model=ProcessingResult,
    summary="Processar foto com Nano Banana",
    status_code=200
)
def process_photo(
    photo_id: UUID,
    request: NanoBananaRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Processa uma foto usando Nano Banana Pro.
    
    Fluxo:
    1. Valida permissões (foto deve pertencer ao usuário)
    2. Verifica qualidade da foto
    3. Verifica saldo de tokens
    4. Chama API Google Gemini (Nano Banana)
    5. Deduz tokens da conta
    6. Retorna foto processada
    
    Parâmetros:
    - prompt: Descrição do que fazer (ex: "Melhorar iluminação")
    - style: Estilo opcional (professional, artistic, etc)
    - advanced_options: Opções avançadas (brightness, contrast, etc)
    
    Custo: 100 tokens por processamento
    
    Requer autenticação como PHOTOGRAPHER.
    """
    
    # Validar que usuário é fotógrafo
    if current_user.role != "PHOTOGRAPHER":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Apenas fotógrafos podem processar fotos"
        )
    
    service = NanoBananaService(db)
    
    result = service.process_photo(
        user_id=current_user.id,
        photo_id=photo_id,
        prompt=request.prompt,
        style=request.style,
        advanced_options=request.advanced_options,
    )
    
    return ProcessingResult(
        success=result["success"],
        photo_id=photo_id,
        processed_photo_url=result["processed_photo_url"],
        tokens_used=result["tokens_used"],
        tokens_remaining=result["tokens_remaining"],
        processing_time_ms=result["processing_time_ms"],
    )


@router.get(
    "/transactions",
    response_model=list[NanoBananaTransaction],
    summary="Listar transações"
)
def list_transactions(
    skip: int = 0,
    limit: int = 10,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Lista histórico de processamentos (transações) do usuário.
    
    Query Parameters:
    - skip: Número de transações a pular (padrão: 0)
    - limit: Limite de transações por página (padrão: 10)
    
    Retorna lista com:
    - id: ID da transação
    - photo_id: ID da foto processada
    - tokens_used: Tokens gastos
    - status: pending, completed, failed
    - created_at: Data de criação
    
    Requer autenticação.
    """
    service = NanoBananaService(db)
    transactions, total = service.get_transactions(
        user_id=current_user.id,
        skip=skip,
        limit=limit,
    )
    
    return transactions


@router.post(
    "/upgrade-plan",
    response_model=UpgradePlanResponse,
    summary="Fazer upgrade de plano"
)
def upgrade_plan(
    request: UpgradePlanRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Faz upgrade do plano de tokens do usuário.
    
    Planos disponíveis:
    - free: 50 tokens (trial)
    - basic: 500 tokens (R$ 9,90)
    - pro: 2000 tokens (R$ 29,90)
    - enterprise: 10000 tokens (R$ 99,90)
    
    Tokens são resetados mensalmente.
    
    Requer autenticação e pagamento bem-sucedido.
    """
    service = NanoBananaService(db)
    
    result = service.upgrade_plan(current_user.id, request.plan)
    
    return UpgradePlanResponse(
        success=result["success"],
        new_plan=result["new_plan"],
        new_balance=result["new_balance"],
        monthly_limit=result["monthly_limit"],
    )


@router.post(
    "/albums/{album_id}/import-batch",
    summary="Importar e processar lote de fotos",
    status_code=200
)
def batch_import_photos(
    album_id: UUID,
    photo_ids: list[UUID],
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Importa múltiplas fotos para um álbum e processa automaticamente com Nano Banana.
    
    Fluxo:
    1. Valida que usuário é dono do álbum
    2. Para cada foto:
       - Verifica qualidade (remove duplicatas, desfocadas, etc)
       - Se passou: processa com Nano Banana (deduz 100 tokens)
       - Se falhou: remove da lista
    3. Retorna resultado com fotos processadas e removidas
    
    Parâmetros:
    - album_id: ID do álbum
    - photo_ids: Lista de IDs das fotos brutas a processar
    
    Retorna:
    - processed_count: Fotos processadas com sucesso
    - removed_count: Fotos removidas (duplicatas, desfocadas, etc)
    - failed_count: Fotos que falharam no processamento
    - tokens_used: Total de tokens gastos
    - tokens_remaining: Tokens restantes
    - details: Detalhes de cada foto processada/removida
    """
    
    service = NanoBananaService(db)
    
    result = service.batch_process_album(
        user_id=current_user.id,
        album_id=album_id,
        photo_ids=photo_ids,
    )
    
    return result


@router.get("/", include_in_schema=False)
def nano_banana_info():
    """Informações sobre Nano Banana"""
    return {
        "name": "Nano Banana",
        "description": "Google Gemini Image Processing & Editing",
        "version": "1.0.0",
        "endpoints": {
            "tokens": "GET /api/nano-banana/tokens",
            "quality_check": "GET /api/nano-banana/photos/{photo_id}/quality-check",
            "process": "POST /api/nano-banana/photos/{photo_id}/process",
            "batch_import": "POST /api/nano-banana/albums/{album_id}/import-batch",
            "transactions": "GET /api/nano-banana/transactions",
            "upgrade_plan": "POST /api/nano-banana/upgrade-plan",
        }
    }
