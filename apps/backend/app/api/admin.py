"""
API de administração: usuários, bloqueio, exclusão, armazenamento.
Acesso restrito a role ADMIN.
"""

from fastapi import APIRouter, Depends, Query, HTTPException, status
from sqlalchemy.orm import Session
from uuid import UUID

from app.core.database import get_db
from app.api.dependencies import get_current_user, require_role
from app.models.user import User
from app.services.admin_service import AdminService
from app.schemas.user import AdminUserResponse, AdminUserUpdate

router = APIRouter(prefix="/api/admin", tags=["admin"])


@router.get("/users", response_model=dict)
def list_users(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    role: str | None = Query(None, description="CLIENT, PHOTOGRAPHER ou ADMIN"),
    search_email: str | None = Query(None),
    current_user: User = Depends(require_role(["ADMIN"])),
    db: Session = Depends(get_db),
):
    """Lista usuários com paginação e filtros (apenas ADMIN)."""
    service = AdminService(db)
    users, total = service.list_users(skip=skip, limit=limit, role=role, search_email=search_email)
    return {
        "items": [AdminUserResponse.model_validate(u) for u in users],
        "total": total,
        "skip": skip,
        "limit": limit,
    }


@router.get("/users/{user_id}", response_model=AdminUserResponse)
def get_user(
    user_id: UUID,
    current_user: User = Depends(require_role(["ADMIN"])),
    db: Session = Depends(get_db),
):
    """Retorna um usuário por ID (apenas ADMIN)."""
    service = AdminService(db)
    user = service.get_user(user_id)
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Usuário não encontrado")
    return AdminUserResponse.model_validate(user)


@router.patch("/users/{user_id}", response_model=AdminUserResponse)
def update_user_block(
    user_id: UUID,
    data: AdminUserUpdate,
    current_user: User = Depends(require_role(["ADMIN"])),
    db: Session = Depends(get_db),
):
    """Atualiza bloqueio de usuário (apenas ADMIN)."""
    service = AdminService(db)
    user = service.update_user_block(user_id, data, current_user.id)
    return AdminUserResponse.model_validate(user)


@router.delete("/users/{user_id}", status_code=204)
def delete_user(
    user_id: UUID,
    current_user: User = Depends(require_role(["ADMIN"])),
    db: Session = Depends(get_db),
):
    """Exclui usuário e dados relacionados em cascata (apenas ADMIN). Não permite excluir a si mesmo ou outro ADMIN."""
    service = AdminService(db)
    service.delete_user(user_id, current_user.id)
    return None


@router.get("/storage", response_model=dict)
def get_storage_stats(
    current_user: User = Depends(require_role(["ADMIN"])),
    db: Session = Depends(get_db),
):
    """Estatísticas de armazenamento: total de usuários, eventos, fotos; por fotógrafo (apenas ADMIN)."""
    service = AdminService(db)
    return service.get_storage_stats()
