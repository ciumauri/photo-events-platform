"""Testes para funções de autenticação do core"""

import pytest
from datetime import timedelta

from app.core.auth import (
    verify_password,
    get_password_hash,
    create_access_token,
    create_refresh_token,
    decode_token,
)
from app.core.config import settings


class TestCoreAuth:
    """Testes para funções de autenticação"""

    def test_get_password_hash(self):
        """Testa geração de hash de senha"""
        password = "test_password_123"
        hashed = get_password_hash(password)
        
        assert hashed != password
        assert len(hashed) > 0
        assert isinstance(hashed, str)

    def test_verify_password_correct(self):
        """Testa verificação de senha correta"""
        password = "test_password_123"
        hashed = get_password_hash(password)
        
        result = verify_password(password, hashed)
        assert result is True

    def test_verify_password_incorrect(self):
        """Testa verificação de senha incorreta"""
        password = "test_password_123"
        hashed = get_password_hash(password)
        
        result = verify_password("wrong_password", hashed)
        assert result is False

    def test_verify_password_different_hashes(self):
        """Testa que hashes diferentes geram resultados diferentes"""
        password = "test_password_123"
        hashed1 = get_password_hash(password)
        hashed2 = get_password_hash(password)
        
        # Hashes devem ser diferentes (salt aleatório)
        assert hashed1 != hashed2
        
        # Mas ambos devem verificar a mesma senha
        assert verify_password(password, hashed1) is True
        assert verify_password(password, hashed2) is True

    def test_create_access_token(self):
        """Testa criação de token de acesso"""
        data = {
            "sub": "user_id",
            "email": "user@example.com",
            "role": "CLIENT",
        }
        token = create_access_token(data)
        
        assert token is not None
        assert isinstance(token, str)
        assert len(token) > 0

    def test_create_access_token_with_expires_delta(self):
        """Testa criação de token com tempo de expiração customizado"""
        data = {
            "sub": "user_id",
            "email": "user@example.com",
        }
        expires_delta = timedelta(hours=2)
        token = create_access_token(data, expires_delta=expires_delta)
        
        # Decodificar e verificar expiração
        payload = decode_token(token)
        assert payload is not None
        assert "exp" in payload

    def test_create_refresh_token(self):
        """Testa criação de token de refresh"""
        data = {
            "sub": "user_id",
            "email": "user@example.com",
        }
        token = create_refresh_token(data)
        
        assert token is not None
        assert isinstance(token, str)
        assert len(token) > 0

    def test_decode_token_valid(self):
        """Testa decodificação de token válido"""
        data = {
            "sub": "user_id",
            "email": "user@example.com",
            "role": "CLIENT",
        }
        token = create_access_token(data)
        payload = decode_token(token)
        
        assert payload is not None
        assert payload["sub"] == "user_id"
        assert payload["email"] == "user@example.com"
        assert payload["role"] == "CLIENT"
        assert "exp" in payload
        assert payload["type"] == "access"

    def test_decode_token_invalid(self):
        """Testa decodificação de token inválido"""
        invalid_token = "invalid_token_string"
        payload = decode_token(invalid_token)
        
        assert payload is None

    def test_decode_token_expired(self):
        """Testa decodificação de token expirado"""
        data = {
            "sub": "user_id",
            "email": "user@example.com",
        }
        # Criar token com expiração no passado
        expires_delta = timedelta(seconds=-1)
        token = create_access_token(data, expires_delta=expires_delta)
        
        # Aguardar um pouco para garantir que expirou
        import time
        time.sleep(1)
        
        payload = decode_token(token)
        # Token expirado deve retornar None
        assert payload is None

    def test_token_contains_type(self):
        """Testa que tokens contêm tipo (access/refresh)"""
        data = {"sub": "user_id"}
        
        access_token = create_access_token(data)
        refresh_token = create_refresh_token(data)
        
        access_payload = decode_token(access_token)
        refresh_payload = decode_token(refresh_token)
        
        assert access_payload["type"] == "access"
        assert refresh_payload["type"] == "refresh"
