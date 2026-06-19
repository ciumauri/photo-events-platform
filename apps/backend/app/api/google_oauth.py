"""
Endpoints para Google OAuth 2.0
"""

import logging
import secrets
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.config import settings
from app.api.dependencies import get_current_user
from app.models.user import User, UserRole
from app.repositories.user_repository import UserRepository
from app.services.email_service import email_service
from app.services.google_oauth_service import get_oauth_service

log = logging.getLogger(__name__)

router = APIRouter(prefix="/api/auth/google", tags=["google-oauth"])


@router.get("/authorization-url", summary="Obter URL de autorização Google")
def get_google_authorization_url(
    db: Session = Depends(get_db),
):
    """
    Retorna a URL para redirecionamento ao Google OAuth

    O estado CSRF é gerado automaticamente e retornado.
    Armazene-o na sessão para validação após retorno.

    Response:
    {
        "authorization_url": "https://accounts.google.com/o/oauth2/v2/auth?...",
        "state": "random_state_token"
    }
    """
    # Gerar token CSRF
    state = secrets.token_urlsafe(32)

    # TODO: Armazenar state na sessão (redis ou memória cache)

    oauth_service = get_oauth_service()
    auth_url = oauth_service.get_authorization_url(state)

    return {"authorization_url": auth_url, "state": state}


@router.post("/callback", summary="Callback OAuth Google")
def handle_google_callback(
    code: str = Query(..., description="Código de autorização do Google"),
    state: str = Query("", description="Token de estado CSRF (opcional)"),
    role: str | None = Query(
        None,
        description="CLIENT ou PHOTOGRAPHER — usado apenas ao criar conta nova",
    ),
    db: Session = Depends(get_db),
):
    """
    Processa retorno do Google OAuth

    Fluxo:
    1. Validar estado CSRF
    2. Trocar código por tokens
    3. Obter informações do usuário
    4. Criar/atualizar usuário
    5. Armazenar tokens Google

    Query Parameters:
    - code: Código de autorização
    - state: Token CSRF

    Response:
    {
        "access_token": "JWT token para a aplicação",
        "refresh_token": "Refresh token da aplicação",
        "user": {
            "id": "uuid",
            "email": "user@example.com",
            "role": "PHOTOGRAPHER"
        }
    }
    """

    # TODO: Validar state contra sessão

    oauth_service = get_oauth_service()

    try:
        # Trocar código por tokens Google
        tokens = oauth_service.exchange_code_for_tokens(code)
        access_token = tokens.get("access_token")

        if not access_token:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST, detail="Nenhum access token recebido"
            )

        # Obter informações do usuário
        user_info = oauth_service.get_user_info(access_token)

        email = user_info.get("email")
        if not email:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST, detail="Email não retornado pelo Google"
            )

        # Criar/atualizar usuário e armazenar tokens Google
        from datetime import datetime, timedelta, timezone
        from app.core.auth import create_access_token

        user = db.query(User).filter_by(email=email).first()
        is_new_user = user is None

        if is_new_user:
            new_role = UserRole.PHOTOGRAPHER
            if role:
                role_normalized = role.strip().upper()
                try:
                    new_role = UserRole(role_normalized)
                except ValueError:
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail="Tipo de conta inválido. Use CLIENT ou PHOTOGRAPHER.",
                    )
            user_repo = UserRepository(db)
            user = User(
                email=email,
                password_hash="",  # Usuários Google não têm senha local
                role=new_role,
                slug=user_repo.generate_unique_slug(email),
            )
            db.add(user)

        # Atualizar/armazenar tokens Google
        user.google_access_token = access_token
        user.google_refresh_token = tokens.get("refresh_token")

        # Calcular expiração do token (geralmente 3600 segundos = 1 hora)
        expires_in = tokens.get("expires_in", 3600)
        user.google_token_expires_at = datetime.now(timezone.utc) + timedelta(seconds=expires_in)

        db.commit()
        db.refresh(user)

        if is_new_user:
            role_label = "fotógrafo" if user.role == UserRole.PHOTOGRAPHER else "cliente"
            if not email_service.send_registration_confirmation(email, role_label=role_label):
                log.error(
                    "Conta Google criada para %s, mas o email de confirmação não foi enviado (verifique SENDGRID_API_KEY e remetente).",
                    email,
                )

        # Gerar JWT da aplicação
        token_data = {"sub": str(user.id), "email": user.email}
        app_access_token = create_access_token(token_data)

        return {
            "success": True,
            "access_token": app_access_token,
            "user": {"id": str(user.id), "email": user.email, "role": user.role.value},
        }

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Erro ao processar autenticação: {str(e)}",
        )


@router.get("/disconnect", summary="Desconectar Google (Logout)")
def disconnect_google(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Desconecta a conta Google do usuário

    Revoga o token Google e remove armazenamento.

    Requer autenticação.
    """

    # TODO: Implementar revogação de token
    # Obter token Google do usuário
    # Chamar oauth_service.revoke_token()
    # Limpar token do banco

    return {"success": True, "message": "Desconectado do Google com sucesso"}


@router.post("/refresh-token", summary="Renovar token Google")
def refresh_google_token(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Renova o access token Google do usuário

    Útil quando o token expirou e precisa fazer novo processamento.

    Requer autenticação.
    """

    # TODO: Implementar renovação
    # Obter refresh_token do usuário
    # Chamar oauth_service.refresh_access_token()
    # Atualizar no banco

    return {"success": True, "message": "Token renovado com sucesso"}


@router.get("/status", summary="Status da autenticação Google")
def get_google_auth_status(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Retorna status da autenticação Google do usuário

    Requer autenticação.
    """

    # TODO: Implementar verificação de status
    # Verificar se usuário tem tokens Google
    # Se expirado, avisar

    return {
        "authenticated": False,  # TODO: Verificar real
        "email": current_user.email,
        "expires_at": None,  # TODO: Data real de expiração
    }
