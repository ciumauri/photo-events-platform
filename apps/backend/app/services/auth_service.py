"""
Serviço de autenticação
"""

import logging

from sqlalchemy.orm import Session
from uuid import UUID
from fastapi import HTTPException, status

from app.repositories.user_repository import UserRepository
from app.models.user import User, UserRole
from app.core.auth import (
    verify_password,
    get_password_hash,
    create_access_token,
    create_refresh_token,
    decode_token,
)
from app.schemas.user import UserCreate, UserLogin, UserUpdateSlug, ForgotPasswordRequest, ResetPasswordRequest
from app.services.email_service import email_service

log = logging.getLogger(__name__)


class AuthService:
    def __init__(self, db: Session):
        self.repository = UserRepository(db)

    def register_user(self, user_data: UserCreate) -> User:
        """Registra um novo usuário"""
        # Verificar se email já existe
        existing_user = self.repository.get_by_email(user_data.email)
        if existing_user:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Email já cadastrado"
            )

        # Criar usuário (slug = nick do email para URL: registraae.com/fotografo)
        slug = self.repository.generate_unique_slug(user_data.email)
        user = User(
            email=user_data.email,
            password_hash=get_password_hash(user_data.password),
            role=user_data.role,
            slug=slug,
        )
        created = self.repository.create(user)
        role_label = "fotógrafo" if user_data.role == UserRole.PHOTOGRAPHER else "cliente"
        if not email_service.send_registration_confirmation(user_data.email, role_label=role_label):
            log.error(
                "Cadastro criado para %s, mas o email de confirmação não foi enviado (verifique SENDGRID_API_KEY e remetente).",
                user_data.email,
            )
        return created

    def authenticate_user(self, login_data: UserLogin) -> dict:
        """Autentica usuário e retorna tokens"""
        # Buscar usuário
        user = self.repository.get_by_email(login_data.email)
        if not user:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Email ou senha incorretos"
            )

        # Verificar senha
        if not verify_password(login_data.password, user.password_hash):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Email ou senha incorretos"
            )

        # Usuário bloqueado (ex.: falta de pagamento)
        if getattr(user, "is_blocked", False):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=getattr(user, "block_reason", None) or "Conta bloqueada. Entre em contato com o suporte."
            )

        # Criar tokens
        token_data = {
            "sub": str(user.id),
            "email": user.email,
            "role": user.role.value,
        }
        
        access_token = create_access_token(token_data)
        refresh_token = create_refresh_token(token_data)

        return {
            "access_token": access_token,
            "refresh_token": refresh_token,
            "token_type": "bearer",
            "user": {
                "id": str(user.id),
                "email": user.email,
                "role": user.role.value,
            }
        }

    _PASSWORD_RESET_SENT_MESSAGE = (
        "Se existir uma conta com este e-mail, enviaremos instruções para redefinir a senha."
    )

    def request_password_reset(self, data: ForgotPasswordRequest) -> dict:
        """Solicita redefinição de senha. Resposta genérica para não revelar se o e-mail existe."""
        user = self.repository.get_by_email(data.email)
        if user:
            if not email_service.send_password_reset_email(user.email, user.id):
                log.error(
                    "Pedido de reset para %s, mas o e-mail não foi enviado (verifique SENDGRID_API_KEY).",
                    user.email,
                )
        return {"message": self._PASSWORD_RESET_SENT_MESSAGE}

    def reset_password(self, data: ResetPasswordRequest) -> dict:
        """Redefine a senha usando o token recebido por e-mail."""
        payload = decode_token(data.token)
        if not payload or payload.get("type") != "password_reset":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Link inválido ou expirado. Solicite uma nova redefinição de senha.",
            )

        try:
            user_id = UUID(str(payload.get("sub")))
        except (TypeError, ValueError):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Link inválido ou expirado. Solicite uma nova redefinição de senha.",
            ) from None

        user = self.repository.get_by_id(user_id)
        if not user:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Link inválido ou expirado. Solicite uma nova redefinição de senha.",
            )

        user.password_hash = get_password_hash(data.new_password)
        self.repository.update(user)
        return {"message": "Senha redefinida com sucesso. Faça login com a nova senha."}

    def get_user_by_id(self, user_id: UUID) -> User | None:
        """Obtém usuário por ID"""
        return self.repository.get_by_id(user_id)

    def update_user_slug(self, user_id: UUID, slug: str) -> User:
        """Atualiza o slug (nick) do usuário para a página pública. Slug deve ser único."""
        user = self.repository.get_by_id(user_id)
        if not user:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Usuário não encontrado",
            )
        slug_lower = slug.strip().lower()
        existing = self.repository.get_by_slug(slug_lower)
        if existing and existing.id != user_id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Este nick já está em uso. Escolha outro.",
            )
        user.slug = slug_lower
        return self.repository.update(user)

    def delete_account(self, user_id: UUID) -> None:
        """Exclusão lógica da conta (LGPD). Dados mantidos para remarketing."""
        user = self.repository.get_by_id(user_id)
        if not user:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Usuário não encontrado",
            )
        self.repository.soft_delete(user)
