from pydantic import BaseModel, EmailStr, field_validator
from datetime import datetime
from uuid import UUID

from app.models.user import UserRole


class UserBase(BaseModel):
    email: EmailStr
    role: UserRole = UserRole.CLIENT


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
    created_at: datetime

    class Config:
        from_attributes = True


class UserLogin(BaseModel):
    email: EmailStr
    password: str
