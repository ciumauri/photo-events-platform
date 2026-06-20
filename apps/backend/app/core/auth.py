"""
Utilitários de autenticação: hash de senha e JWT
"""

from datetime import datetime, timedelta
from typing import Optional
from uuid import UUID
from jose import JWTError, jwt
import bcrypt

from app.core.config import settings


def _truncate_password(password: str) -> bytes:
    """Trunca senha para 72 bytes (limitação do bcrypt)"""
    password_bytes = password.encode('utf-8')
    if len(password_bytes) > 72:
        # Truncar para 72 bytes
        password_bytes = password_bytes[:72]
        # Remover bytes incompletos no final se necessário (caracteres UTF-8)
        while len(password_bytes) > 0 and (password_bytes[-1] & 0xC0) == 0x80:
            password_bytes = password_bytes[:-1]
    return password_bytes


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verifica se a senha está correta"""
    password_bytes = _truncate_password(plain_password)
    try:
        return bcrypt.checkpw(password_bytes, hashed_password.encode('utf-8'))
    except Exception:
        return False


def get_password_hash(password: str) -> str:
    """Gera hash da senha usando bcrypt"""
    password_bytes = _truncate_password(password)
    salt = bcrypt.gensalt()
    hashed = bcrypt.hashpw(password_bytes, salt)
    return hashed.decode('utf-8')


def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    """Cria token JWT de acesso"""
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(minutes=settings.access_token_expire_minutes)
    
    to_encode.update({"exp": expire, "type": "access"})
    encoded_jwt = jwt.encode(to_encode, settings.secret_key, algorithm=settings.algorithm)
    return encoded_jwt


def create_refresh_token(data: dict) -> str:
    """Cria token JWT de refresh"""
    to_encode = data.copy()
    expire = datetime.utcnow() + timedelta(days=settings.refresh_token_expire_days)
    to_encode.update({"exp": expire, "type": "refresh"})
    encoded_jwt = jwt.encode(to_encode, settings.secret_key, algorithm=settings.algorithm)
    return encoded_jwt


def decode_token(token: str) -> Optional[dict]:
    """Decodifica e valida token JWT"""
    try:
        payload = jwt.decode(token, settings.secret_key, algorithms=[settings.algorithm])
        return payload
    except JWTError:
        return None


def create_post_purchase_login_token(user_id: UUID, expires_days: int = 7) -> str:
    """JWT de uso único implícito (expira) para auto-login após compra via link no e-mail."""
    expire = datetime.utcnow() + timedelta(days=expires_days)
    to_encode = {
        "sub": str(user_id),
        "exp": expire,
        "type": "post_purchase_login",
    }
    return jwt.encode(to_encode, settings.secret_key, algorithm=settings.algorithm)


def create_password_reset_token(user_id: UUID, expires_hours: int = 1) -> str:
    """JWT para redefinição de senha via link no e-mail."""
    expire = datetime.utcnow() + timedelta(hours=expires_hours)
    to_encode = {
        "sub": str(user_id),
        "exp": expire,
        "type": "password_reset",
    }
    return jwt.encode(to_encode, settings.secret_key, algorithm=settings.algorithm)


def create_share_download_token(
    buyer_id: UUID, photo_ids: list[UUID], expires_hours: int
) -> tuple[str, datetime]:
    """JWT de curta duração para descarregar ZIP das fotos partilhadas por quem comprou."""
    expire = datetime.utcnow() + timedelta(hours=expires_hours)
    to_encode = {
        "sub": str(buyer_id),
        "pids": [str(x) for x in photo_ids],
        "exp": expire,
        "type": "share_download",
    }
    encoded_jwt = jwt.encode(to_encode, settings.secret_key, algorithm=settings.algorithm)
    return encoded_jwt, expire
