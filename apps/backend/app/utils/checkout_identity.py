from __future__ import annotations

import hashlib
from datetime import datetime, timedelta, timezone

from jose import jwt

from app.core.config import settings


def document_hash(doc_digits: str) -> str:
    """
    Hash estável do documento (CPF/CNPJ) para lookup sem armazenar o número em claro.
    Usa secret_key como pepper.
    """
    raw = f"{settings.secret_key}:{doc_digits}".encode("utf-8")
    return hashlib.sha256(raw).hexdigest()


def build_identity_token(*, email: str, doc_hash: str, ttl_days: int = 30) -> str:
    now = datetime.now(timezone.utc)
    exp = now + timedelta(days=ttl_days)
    payload = {
        "sub": "checkout_identity",
        "email": (email or "").strip().lower(),
        "doc_hash": doc_hash,
        "exp": int(exp.timestamp()),
        "iat": int(now.timestamp()),
    }
    return jwt.encode(payload, settings.secret_key, algorithm=settings.algorithm)


def decode_identity_token(token: str) -> dict:
    return jwt.decode(token, settings.secret_key, algorithms=[settings.algorithm])

