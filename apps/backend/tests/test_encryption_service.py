"""
Testes para serviço de criptografia de API Keys
"""

import pytest
from app.services.encryption_service import encrypt_api_key, decrypt_api_key


class TestEncryptionService:
    """Testes para serviço de criptografia"""
    
    def test_encrypt_api_key(self):
        """Deve criptografar API Key corretamente"""
        api_key = "test-api-key-1234567890"
        encrypted = encrypt_api_key(api_key)
        
        assert encrypted is not None
        assert encrypted != api_key  # Deve estar criptografado
        assert len(encrypted) > 0
    
    def test_decrypt_api_key(self):
        """Deve descriptografar API Key corretamente"""
        api_key = "test-api-key-1234567890"
        encrypted = encrypt_api_key(api_key)
        decrypted = decrypt_api_key(encrypted)
        
        assert decrypted == api_key
    
    def test_encrypt_decrypt_round_trip(self):
        """Deve manter a chave original após criptografar e descriptografar"""
        original_key = "my-secret-api-key-abcdefghijklmnopqrstuvwxyz"
        encrypted = encrypt_api_key(original_key)
        decrypted = decrypt_api_key(encrypted)
        
        assert decrypted == original_key
    
    def test_encrypt_empty_string(self):
        """Deve retornar string vazia para chave vazia"""
        encrypted = encrypt_api_key("")
        assert encrypted == ""
    
    def test_decrypt_empty_string(self):
        """Deve retornar string vazia para chave criptografada vazia"""
        decrypted = decrypt_api_key("")
        assert decrypted == ""
    
    def test_encrypt_different_keys_produce_different_output(self):
        """Chaves diferentes devem produzir criptografias diferentes"""
        key1 = "key-1"
        key2 = "key-2"
        
        encrypted1 = encrypt_api_key(key1)
        encrypted2 = encrypt_api_key(key2)
        
        assert encrypted1 != encrypted2
    
    def test_decrypt_invalid_encrypted_key(self):
        """Deve retornar string vazia para chave criptografada inválida"""
        # Tentar descriptografar algo que não é uma chave válida
        decrypted = decrypt_api_key("invalid-encrypted-data!!!")
        # Deve retornar vazio ou lançar exceção que é tratada
        assert decrypted == "" or decrypted is None
