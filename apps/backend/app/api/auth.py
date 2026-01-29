"""
Rotas de autenticação e cadastro
"""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.services.auth_service import AuthService
from app.schemas.user import UserCreate, UserLogin, UserResponse, UserUpdateSlug
from app.api.dependencies import get_current_user
from app.models.user import User

router = APIRouter(prefix="/api/auth", tags=["auth"])


@router.post("/register", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
def register(user_data: UserCreate, db: Session = Depends(get_db)):
    """
    Registra um novo usuário (cliente ou fotógrafo)
    
    - **email**: Email do usuário (deve ser único)
    - **password**: Senha do usuário
    - **role**: CLIENT ou PHOTOGRAPHER (padrão: CLIENT)
    """
    service = AuthService(db)
    try:
        user = service.register_user(user_data)
        return user
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Erro ao registrar usuário: {str(e)}"
        )


@router.post("/login")
def login(login_data: UserLogin, db: Session = Depends(get_db)):
    """
    Autentica usuário e retorna tokens JWT
    
    - **email**: Email do usuário
    - **password**: Senha do usuário
    
    Retorna:
    - **access_token**: Token de acesso (válido por 30 minutos)
    - **refresh_token**: Token de refresh (válido por 7 dias)
    - **user**: Dados do usuário autenticado
    """
    service = AuthService(db)
    return service.authenticate_user(login_data)


@router.get("/me", response_model=UserResponse)
def get_current_user_info(current_user: User = Depends(get_current_user)):
    """
    Retorna informações do usuário autenticado (inclui slug para página pública).
    
    Requer autenticação via Bearer token
    """
    return current_user


@router.patch("/me/slug", response_model=UserResponse)
def update_my_slug(
    data: UserUpdateSlug,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Atualiza o nick (slug) do usuário para a página pública: registraae.com/seu-nick
    
    Requer autenticação. Slug deve ser único (2-30 caracteres, letras minúsculas, números e hífen).
    """
    service = AuthService(db)
    updated = service.update_user_slug(current_user.id, data.slug)
    return updated
