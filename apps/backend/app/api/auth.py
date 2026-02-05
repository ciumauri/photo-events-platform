"""
Rotas de autenticação e cadastro
"""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from pydantic import BaseModel

from app.core.database import get_db
from app.services.auth_service import AuthService
from app.services.encryption_service import encrypt_api_key, decrypt_api_key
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


@router.patch("/slug", response_model=UserResponse)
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


class GeminiApiKeyRequest(BaseModel):
    api_key: str


class GeminiApiKeyResponse(BaseModel):
    has_api_key: bool
    message: str


@router.put("/gemini-api-key", response_model=GeminiApiKeyResponse)
def save_gemini_api_key(
    data: GeminiApiKeyRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Salva a API Key do Google Gemini do usuário (BYOK - Bring Your Own Key)
    
    A API Key é criptografada antes de ser armazenada no banco.
    Quando o usuário usar "Tratar com IA", será usada a API Key dele ao invés da do sistema.
    
    Para obter uma API Key:
    1. Acesse https://aistudio.google.com/apikey
    2. Crie uma nova API Key
    3. Cole aqui
    
    Requer autenticação.
    """
    if not data.api_key or len(data.api_key.strip()) < 10:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="API Key inválida"
        )
    
    # Criptografar e salvar
    current_user.gemini_api_key_encrypted = encrypt_api_key(data.api_key.strip())
    db.add(current_user)
    db.commit()
    
    return GeminiApiKeyResponse(
        has_api_key=True,
        message="API Key salva com sucesso! Agora você usa sua própria cota do Gemini."
    )


@router.get("/gemini-api-key", response_model=GeminiApiKeyResponse)
def get_gemini_api_key_status(
    current_user: User = Depends(get_current_user),
):
    """
    Verifica se o usuário tem uma API Key cadastrada
    
    Não retorna a API Key por segurança, apenas indica se está cadastrada.
    """
    has_key = bool(current_user.gemini_api_key_encrypted)
    return GeminiApiKeyResponse(
        has_api_key=has_key,
        message="API Key cadastrada" if has_key else "Nenhuma API Key cadastrada"
    )


@router.delete("/gemini-api-key", response_model=GeminiApiKeyResponse)
def delete_gemini_api_key(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Remove a API Key do usuário
    
    Após remover, o sistema voltará a usar a API Key do sistema (se configurada).
    """
    current_user.gemini_api_key_encrypted = None
    db.add(current_user)
    db.commit()
    
    return GeminiApiKeyResponse(
        has_api_key=False,
        message="API Key removida com sucesso"
    )


@router.delete("/me", status_code=204)
def delete_my_account(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Exclui a conta do usuário (exclusão lógica - LGPD).
    
    Os dados são mantidos para fins de remarketing e conformidade.
    O usuário não poderá mais fazer login após a exclusão.
    """
    service = AuthService(db)
    service.delete_account(current_user.id)
    return None
