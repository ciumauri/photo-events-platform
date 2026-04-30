from sqlalchemy import Column, String, DateTime, Boolean, Enum as SQLEnum
from sqlalchemy.dialects.postgresql import UUID as PG_UUID
from sqlalchemy.sql import func
from sqlalchemy.orm import relationship
import uuid
import enum
import os

from app.core.database import Base
from app.core.db_compat import CompatUUID


def _use_sqlite():
    return "sqlite" in (os.environ.get("DATABASE_URL") or "").lower()


class UserRole(str, enum.Enum):
    CLIENT = "CLIENT"
    PHOTOGRAPHER = "PHOTOGRAPHER"
    ADMIN = "ADMIN"


class UserPlan(str, enum.Enum):
    """Plano do usuário: FREE não tem acesso a recursos de IA (upload com IA, edição com IA, etc.)."""
    FREE = "FREE"
    PRO = "PRO"
    PRO_PLUS = "PRO_PLUS"
    ENTERPRISE = "ENTERPRISE"


class User(Base):
    __tablename__ = "users"

    id = Column(
        PG_UUID(as_uuid=True) if not _use_sqlite() else CompatUUID(),
        primary_key=True,
        default=uuid.uuid4,
    )
    email = Column(String, unique=True, index=True, nullable=False)
    password_hash = Column(String, nullable=False)
    role = Column(SQLEnum(UserRole), nullable=False, default=UserRole.CLIENT)
    plan = Column(
        SQLEnum(UserPlan, name="userplan", create_type=True) if _use_sqlite() else SQLEnum(UserPlan, name="userplan", create_type=False),
        nullable=False,
        default=UserPlan.FREE,
    )
    slug = Column(String, unique=True, index=True, nullable=True)  # nick na URL: registraae.com/fotografo
    is_blocked = Column(Boolean, nullable=False, default=False)
    block_reason = Column(String(500), nullable=True)  # ex: "Falta de pagamento"
    
    # Google OAuth tokens para usar Google Gemini API
    google_access_token = Column(String, nullable=True)  # Access token do Google OAuth
    google_refresh_token = Column(String, nullable=True)  # Refresh token para renovar
    google_token_expires_at = Column(DateTime(timezone=True), nullable=True)  # Quando expira
    
    # BYOK (Bring Your Own Key) - API Key do Gemini do próprio usuário
    gemini_api_key_encrypted = Column(String, nullable=True)  # API Key criptografada do usuário

    # Imagem do badge (avatar na listagem de álbuns); caminho s3:// no storage
    badge_image_path = Column(String, nullable=True)

    # Repasse PIX (fotógrafo): dados para o administrador efetuar o pagamento
    payout_pix_key = Column(String(255), nullable=True)
    payout_pix_key_type = Column(String(32), nullable=True)  # email | cpf | cnpj | phone | random
    payout_account_holder = Column(String(200), nullable=True)  # nome completo do titular

    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    deleted_at = Column(DateTime(timezone=True), nullable=True)  # Exclusão lógica (LGPD - remarketing)
