"""
Rotas de autenticação e cadastro
"""

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status
from sqlalchemy.orm import Session
from pydantic import BaseModel
from uuid import UUID

from app.core.database import get_db
from app.core.auth import decode_token
from app.services.auth_service import AuthService
from app.services.encryption_service import encrypt_api_key
from app.services.storage_service import StorageService
from app.schemas.user import UserCreate, UserLogin, UserResponse, UserUpdateSlug, ForgotPasswordRequest, ResetPasswordRequest, MessageResponse
from app.schemas.withdrawal import UserPayoutProfileUpdate
from app.api.dependencies import get_current_user, require_role
from app.api.auth_helpers import user_response_with_badge
from app.models.user import User
from app.services.badge_image_service import normalize_photographer_badge_jpeg
from app.services.guest_checkout_tokens import build_guest_session_tokens
from app.schemas.order import GuestSessionUser

router = APIRouter(prefix="/api/auth", tags=["auth"])

_storage = StorageService()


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
        return user_response_with_badge(user, _storage)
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


class PostPurchaseSessionResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    user: GuestSessionUser


@router.post("/post-purchase-session", response_model=PostPurchaseSessionResponse)
def post_purchase_session(
    token: str = Query(..., min_length=10),
    db: Session = Depends(get_db),
):
    """
    Troca o magic link do e-mail pós-compra por tokens JWT (auto-login).
    Link válido por 7 dias.
    """
    payload = decode_token(token)
    if not payload or payload.get("type") != "post_purchase_login":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Link inválido ou expirado. Faça login com seu email e senha.",
        )

    try:
        user_id = UUID(str(payload.get("sub")))
    except (TypeError, ValueError):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Link inválido ou expirado. Faça login com seu email e senha.",
        ) from None

    user = db.get(User, user_id)
    if not user or user.deleted_at is not None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Conta não encontrada.",
        )

    access_token, refresh_token, session_user = build_guest_session_tokens(user)
    return PostPurchaseSessionResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        user=session_user,
    )


@router.post("/forgot-password", response_model=MessageResponse)
def forgot_password(data: ForgotPasswordRequest, db: Session = Depends(get_db)):
    """
    Solicita redefinição de senha por e-mail.

    Sempre retorna a mesma mensagem, independentemente de o e-mail existir na base.
    """
    service = AuthService(db)
    return service.request_password_reset(data)


@router.post("/reset-password", response_model=MessageResponse)
def reset_password(data: ResetPasswordRequest, db: Session = Depends(get_db)):
    """Redefine a senha com o token recebido no e-mail (válido por 1 hora)."""
    service = AuthService(db)
    return service.reset_password(data)


@router.get("/me", response_model=UserResponse)
def get_current_user_info(current_user: User = Depends(get_current_user)):
    """
    Retorna informações do usuário autenticado (inclui slug para página pública).
    
    Requer autenticação via Bearer token
    """
    return user_response_with_badge(current_user, _storage)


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
    return user_response_with_badge(updated, _storage)


@router.patch("/payout-profile", response_model=UserResponse)
def update_payout_profile(
    data: UserPayoutProfileUpdate,
    current_user: User = Depends(require_role(["PHOTOGRAPHER", "ADMIN"])),
    db: Session = Depends(get_db),
):
    """Cadastra ou atualiza chave PIX e titular para receber repasses (saques)."""
    updates = data.model_dump(exclude_unset=True)
    for field in ("payout_pix_key", "payout_pix_key_type", "payout_account_holder"):
        if field in updates:
            setattr(current_user, field, updates[field])
    db.add(current_user)
    db.commit()
    db.refresh(current_user)
    return user_response_with_badge(current_user, _storage)


@router.post("/badge-image", response_model=UserResponse)
async def upload_badge_image(
    file: UploadFile = File(...),
    current_user: User = Depends(require_role(["PHOTOGRAPHER", "ADMIN"])),
    db: Session = Depends(get_db),
):
    """Envia imagem do badge; é redimensionada e guardada como JPEG (~256px, leve)."""
    content = await file.read()
    if len(content) == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Arquivo vazio",
        )
    try:
        jpeg_bytes = normalize_photographer_badge_jpeg(content)
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e),
        ) from e
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Não foi possível processar a imagem. Use JPG, PNG, GIF ou WebP.",
        )

    if current_user.badge_image_path:
        _storage.delete_photo(current_user.badge_image_path)

    new_path = _storage.upload_photographer_badge_jpeg(current_user.id, jpeg_bytes)
    current_user.badge_image_path = new_path
    db.add(current_user)
    db.commit()
    db.refresh(current_user)
    return user_response_with_badge(current_user, _storage)


@router.delete("/badge-image", response_model=UserResponse)
def delete_badge_image(
    current_user: User = Depends(require_role(["PHOTOGRAPHER", "ADMIN"])),
    db: Session = Depends(get_db),
):
    """Remove a imagem do badge do fotógrafo."""
    if current_user.badge_image_path:
        _storage.delete_photo(current_user.badge_image_path)
        current_user.badge_image_path = None
        db.add(current_user)
        db.commit()
        db.refresh(current_user)
    return user_response_with_badge(current_user, _storage)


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
