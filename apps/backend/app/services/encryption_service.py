"""
Serviço para criptografar/descriptografar dados sensíveis (ex: API Keys)
"""

import base64
from cryptography.fernet import Fernet
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC
from app.core.config import settings


def _get_encryption_key() -> bytes:
    """
    Gera chave de criptografia a partir do SECRET_KEY
    """
    # Usar SECRET_KEY como salt para derivar a chave
    kdf = PBKDF2HMAC(
        algorithm=hashes.SHA256(),
        length=32,
        salt=settings.secret_key.encode()[:16].ljust(16, b'0'),  # Garantir 16 bytes
        iterations=100000,
    )
    key = base64.urlsafe_b64encode(kdf.derive(settings.secret_key.encode()))
    return key


def encrypt_api_key(api_key: str) -> str:
    """
    Criptografa uma API Key para armazenamento seguro
    
    Args:
        api_key: API Key em texto plano
        
    Returns:
        API Key criptografada (string base64)
    """
    if not api_key:
        return ""
    
    fernet = Fernet(_get_encryption_key())
    encrypted = fernet.encrypt(api_key.encode())
    return encrypted.decode()


def decrypt_api_key(encrypted_api_key: str) -> str:
    """
    Descriptografa uma API Key armazenada
    
    Args:
        encrypted_api_key: API Key criptografada
        
    Returns:
        API Key em texto plano
    """
    if not encrypted_api_key:
        return ""
    
    try:
        fernet = Fernet(_get_encryption_key())
        decrypted = fernet.decrypt(encrypted_api_key.encode())
        return decrypted.decode()
    except Exception as e:
        # Se falhar, retornar vazio (chave inválida ou corrompida)
        return ""
