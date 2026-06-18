"""
API de administração: usuários, bloqueio, exclusão, armazenamento.
Acesso restrito a role ADMIN.
"""

from fastapi import APIRouter, Depends, Query, HTTPException, status
from sqlalchemy.orm import Session
from uuid import UUID

from app.core.database import get_db
from app.api.dependencies import require_role
from app.models.user import User
from app.services.admin_service import AdminService
from app.services.album_service import AlbumService
from app.services.stripe_settings_service import StripeSettingsService
from app.services.mercado_pago_settings_service import MercadoPagoSettingsService
from app.services.payment_routing_service import PaymentRoutingService
from app.schemas.user import AdminUserResponse, AdminUserUpdate
from app.schemas.admin_stripe import AdminStripeSettingsResponse, AdminStripeSettingsUpdate
from app.schemas.admin_mercado_pago import (
    AdminMercadoPagoSettingsResponse,
    AdminMercadoPagoSettingsUpdate,
)
from app.schemas.payment_routing import AdminPaymentRoutingResponse, AdminPaymentRoutingUpdate
from app.schemas.admin_album import (
    AdminAlbumListResponse,
    AdminAlbumItem,
    AdminAlbumVisibilityUpdate,
    album_to_admin_item,
)

router = APIRouter(prefix="/api/admin", tags=["admin"])


@router.get("/users", response_model=dict, summary="Listar usuários")
def list_users(
    skip: int = Query(0, ge=0, description="Número de usuários a pular"),
    limit: int = Query(50, ge=1, le=100, description="Limite de usuários por página"),
    role: str | None = Query(None, description="Filtro por role: CLIENT, PHOTOGRAPHER ou ADMIN"),
    search_email: str | None = Query(None, description="Buscar por email (substring)"),
    current_user: User = Depends(require_role(["ADMIN"])),
    db: Session = Depends(get_db),
):
    """
    Lista todos os usuários com paginação e filtros.
    
    Retorna uma lista de usuários com metadados (total, skip, limit).
    Requer autenticação como ADMIN.
    """
    service = AdminService(db)
    users, total = service.list_users(skip=skip, limit=limit, role=role, search_email=search_email)
    return {
        "items": [AdminUserResponse.model_validate(u) for u in users],
        "total": total,
        "skip": skip,
        "limit": limit,
    }


@router.get("/users/{user_id}", response_model=AdminUserResponse, summary="Obter usuário por ID")
def get_user(
    user_id: UUID,
    current_user: User = Depends(require_role(["ADMIN"])),
    db: Session = Depends(get_db),
):
    """
    Retorna os detalhes de um usuário específico.
    
    Inclui informações de bloqueio (is_blocked, block_reason).
    Requer autenticação como ADMIN.
    """
    service = AdminService(db)
    user = service.get_user(user_id)
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Usuário não encontrado")
    return AdminUserResponse.model_validate(user)


@router.patch("/users/{user_id}", response_model=AdminUserResponse, summary="Bloquear/desbloquear usuário")
def update_user_block(
    user_id: UUID,
    data: AdminUserUpdate,
    current_user: User = Depends(require_role(["ADMIN"])),
    db: Session = Depends(get_db),
):
    """
    Bloqueia ou desbloqueia um usuário.
    
    - Pode ser usado para bloquear por falta de pagamento
    - Define uma razão de bloqueio (block_reason)
    - Admin não pode bloquear outro admin
    - Requer autenticação como ADMIN
    """
    service = AdminService(db)
    user = service.update_user_block(user_id, data, current_user.id)
    return AdminUserResponse.model_validate(user)


@router.delete("/users/{user_id}", status_code=204, summary="Excluir usuário")
def delete_user(
    user_id: UUID,
    current_user: User = Depends(require_role(["ADMIN"])),
    db: Session = Depends(get_db),
):
    """
    Exclui um usuário e todos os seus dados relacionados em cascata.
    
    Deleta em cascata:
    - Eventos do fotógrafo
    - Fotos dos eventos
    - Pedidos do usuário
    - Items dos pedidos
    
    Restrições:
    - Não permite excluir a si mesmo
    - Não permite excluir outro administrador
    - Requer autenticação como ADMIN
    """
    service = AdminService(db)
    service.delete_user(user_id, current_user.id)
    return None


@router.get("/storage", response_model=dict, summary="Estatísticas de armazenamento")
def get_storage_stats(
    current_user: User = Depends(require_role(["ADMIN"])),
    db: Session = Depends(get_db),
):
    """
    Retorna estatísticas de armazenamento do sistema.
    
    Informações retornadas:
    - total_users: Número total de usuários
    - total_events: Número total de eventos
    - total_photos: Número total de fotos
    - by_photographer: Detalhamento por fotógrafo (eventos e fotos)
    
    Requer autenticação como ADMIN.
    """
    service = AdminService(db)
    return service.get_storage_stats()


@router.get(
    "/stripe-settings",
    response_model=AdminStripeSettingsResponse,
    summary="Configuração Stripe (admin)",
)
def get_stripe_settings(
    current_user: User = Depends(require_role(["ADMIN"])),
    db: Session = Depends(get_db),
):
    """Chaves públicas e metadados; segredos nunca são devolvidos em claro."""
    return StripeSettingsService(db).get_public_response()


@router.patch(
    "/stripe-settings",
    response_model=AdminStripeSettingsResponse,
    summary="Atualizar configuração Stripe (admin)",
)
def patch_stripe_settings(
    data: AdminStripeSettingsUpdate,
    current_user: User = Depends(require_role(["ADMIN"])),
    db: Session = Depends(get_db),
):
    """Grava chaves live/test, modo ativo (produção vs sandbox) e faixas de comissão."""
    return StripeSettingsService(db).update(data)


@router.get(
    "/mercado-pago-settings",
    response_model=AdminMercadoPagoSettingsResponse,
    summary="Configuração Mercado Pago (admin)",
)
def get_mercado_pago_settings(
    current_user: User = Depends(require_role(["ADMIN"])),
    db: Session = Depends(get_db),
):
    """Chaves públicas e metadados; access token nunca devolvido em claro."""
    return MercadoPagoSettingsService(db).get_public_response()


@router.patch(
    "/mercado-pago-settings",
    response_model=AdminMercadoPagoSettingsResponse,
    summary="Atualizar configuração Mercado Pago (admin)",
)
def patch_mercado_pago_settings(
    data: AdminMercadoPagoSettingsUpdate,
    current_user: User = Depends(require_role(["ADMIN"])),
    db: Session = Depends(get_db),
):
    """Grava chaves de produção e de teste e o modo ativo (produção vs teste)."""
    return MercadoPagoSettingsService(db).update(data)


@router.get(
    "/payment-routing",
    response_model=AdminPaymentRoutingResponse,
    summary="Encaminhamento PIX / cartão (qual gateway recebe cada método)",
)
def get_payment_routing(
    current_user: User = Depends(require_role(["ADMIN"])),
    db: Session = Depends(get_db),
):
    return PaymentRoutingService(db).get_admin_response()


@router.patch(
    "/payment-routing",
    response_model=AdminPaymentRoutingResponse,
    summary="Definir qual gateway processa PIX e qual processa cartão",
)
def patch_payment_routing(
    data: AdminPaymentRoutingUpdate,
    current_user: User = Depends(require_role(["ADMIN"])),
    db: Session = Depends(get_db),
):
    return PaymentRoutingService(db).update(data)


@router.get(
    "/albums",
    response_model=AdminAlbumListResponse,
    summary="Listar álbuns (admin)",
)
def list_albums_admin(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    search: str | None = Query(None, description="Nome do álbum ou email do fotógrafo"),
    photographer_id: UUID | None = Query(None, description="Filtrar por fotógrafo"),
    current_user: User = Depends(require_role(["ADMIN"])),
    db: Session = Depends(get_db),
):
    """Álbuns ativos (não excluídos logicamente) de qualquer utilizador."""
    service = AlbumService(db)
    albums, total = service.admin_list_albums(
        skip=skip, limit=limit, search=search, photographer_id=photographer_id
    )
    return AdminAlbumListResponse(
        items=[album_to_admin_item(a) for a in albums],
        total=total,
        skip=skip,
        limit=limit,
    )


@router.patch(
    "/albums/{album_id}/visibility",
    response_model=AdminAlbumItem,
    summary="Ocultar ou mostrar álbum na listagem pública (admin)",
)
def admin_patch_album_visibility(
    album_id: UUID,
    data: AdminAlbumVisibilityUpdate,
    current_user: User = Depends(require_role(["ADMIN"])),
    db: Session = Depends(get_db),
):
    """
    Álbum raiz: altera `visible_in_public_list` (home e perfil do fotógrafo).
    Pasta: publica ou oculta via status (PUBLISHED / DRAFT) dentro do álbum pai.
    """
    service = AlbumService(db)
    try:
        album = service.admin_set_public_visibility(album_id, data.visible_in_public_list)
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))
    return album_to_admin_item(album)


@router.delete("/albums/{album_id}", status_code=204, summary="Excluir álbum (admin, exclusão lógica)")
def admin_delete_album(
    album_id: UUID,
    current_user: User = Depends(require_role(["ADMIN"])),
    db: Session = Depends(get_db),
):
    """Soft delete do álbum e subálbuns diretos, independentemente do dono."""
    service = AlbumService(db)
    try:
        service.admin_soft_delete_album(album_id)
    except ValueError as e:
        low = str(e).lower()
        code = status.HTTP_404_NOT_FOUND if "não encontrado" in low else status.HTTP_400_BAD_REQUEST
        raise HTTPException(status_code=code, detail=str(e))
    return None
