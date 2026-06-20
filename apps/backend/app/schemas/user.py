from pydantic import BaseModel, EmailStr, field_validator
from datetime import datetime
from uuid import UUID

from app.models.user import UserRole, UserPlan


class UserBase(BaseModel):
    email: EmailStr
    role: UserRole = UserRole.CLIENT
    plan: UserPlan = UserPlan.FREE


class UserCreate(UserBase):
    password: str

    @field_validator('password')
    @classmethod
    def validate_password_length(cls, v: str) -> str:
        """Valida tamanho mínimo da senha"""
        if len(v) < 6:
            raise ValueError("A senha deve ter pelo menos 6 caracteres")
        # Nota: bcrypt tem limitação de 72 bytes, mas isso é tratado no auth.py
        # Não truncamos aqui para não confundir o usuário
        return v


class UserResponse(UserBase):
    id: UUID
    slug: str | None = None  # nick para página: registraae.com/nick
    plan: UserPlan = UserPlan.FREE
    created_at: datetime
    badge_image_url: str | None = None  # URL assinada; preenchida na API, não vem do ORM
    payout_pix_key: str | None = None
    payout_pix_key_type: str | None = None
    payout_account_holder: str | None = None

    class Config:
        from_attributes = True


class UserUpdateSlug(BaseModel):
    """Atualização do slug (nick) do usuário para a página pública."""
    slug: str

    @field_validator("slug")
    @classmethod
    def validate_slug(cls, v: str) -> str:
        v = v.strip().lower()
        if len(v) < 2:
            raise ValueError("O nick deve ter pelo menos 2 caracteres")
        if len(v) > 30:
            raise ValueError("O nick deve ter no máximo 30 caracteres")
        import re
        if not re.match(r"^[a-z0-9][a-z0-9_-]*$", v):
            raise ValueError("Use apenas letras minúsculas, números e hífen (ex: meu-nick)")
        return v


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    token: str
    new_password: str

    @field_validator("new_password")
    @classmethod
    def validate_password_length(cls, v: str) -> str:
        if len(v) < 6:
            raise ValueError("A senha deve ter pelo menos 6 caracteres")
        return v


class MessageResponse(BaseModel):
    message: str


class AdminUserResponse(BaseModel):
    """Resposta de usuário para painel admin (inclui bloqueio e plano)."""
    id: UUID
    email: str
    role: UserRole
    plan: UserPlan = UserPlan.FREE
    slug: str | None = None
    is_blocked: bool = False
    block_reason: str | None = None
    created_at: datetime

    class Config:
        from_attributes = True


class AdminUserUpdate(BaseModel):
    """Atualização de usuário pelo admin (bloquear/desbloquear, alterar plano)."""
    is_blocked: bool | None = None
    block_reason: str | None = None
    plan: UserPlan | None = None
