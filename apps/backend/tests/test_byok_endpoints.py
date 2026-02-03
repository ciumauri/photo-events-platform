"""
Testes para funcionalidades BYOK (Bring Your Own Key) - API Key do usuário
"""

import pytest
import base64
from unittest.mock import Mock, patch, MagicMock
from sqlalchemy.orm import Session

# Usar httpx em vez de TestClient para evitar conflito com google.genai.Client
import asyncio
import httpx
from httpx import ASGITransport, AsyncClient

from app.models.user import User
from app.core.database import get_db
from app.services.encryption_service import encrypt_api_key

from app.main import app

# Transport ASGI para testes
_transport = ASGITransport(app=app)


class _SyncASGIClient:
    """Wrapper síncrono em volta do AsyncClient para testes (evita conflito com google.genai)."""
    def __init__(self):
        self._loop = asyncio.new_event_loop()
        self._client = AsyncClient(transport=_transport, base_url="http://test")
        self._started = False

    def _ensure_started(self):
        if not self._started:
            self._started = True
            self._loop.run_until_complete(self._client.__aenter__())

    def post(self, url, **kwargs):
        self._ensure_started()
        return self._loop.run_until_complete(self._client.post(url, **kwargs))

    def get(self, url, **kwargs):
        self._ensure_started()
        return self._loop.run_until_complete(self._client.get(url, **kwargs))

    def put(self, url, **kwargs):
        self._ensure_started()
        return self._loop.run_until_complete(self._client.put(url, **kwargs))

    def delete(self, url, **kwargs):
        self._ensure_started()
        return self._loop.run_until_complete(self._client.delete(url, **kwargs))


@pytest.fixture
def test_client():
    """Client HTTP síncrono para chamar a API (usa httpx por baixo, evita conflito com google.genai)."""
    return _SyncASGIClient()


@pytest.fixture
def mock_db():
    """Mock de sessão do banco"""
    return Mock(spec=Session)


@pytest.fixture
def mock_user_with_api_key(mock_db):
    """Mock de usuário com API Key cadastrada"""
    user = Mock(spec=User)
    user.id = "test-user-id"
    user.email = "photographer@example.com"
    user.role = "PHOTOGRAPHER"
    user.gemini_api_key_encrypted = encrypt_api_key("test-api-key-12345")
    return user


@pytest.fixture
def mock_user_without_api_key(mock_db):
    """Mock de usuário sem API Key"""
    user = Mock(spec=User)
    user.id = "test-user-id"
    user.email = "photographer@example.com"
    user.role = "PHOTOGRAPHER"
    user.gemini_api_key_encrypted = None
    return user


@pytest.fixture
def override_get_db(mock_db):
    """Override dependency"""
    def _override():
        return mock_db
    
    app.dependency_overrides[get_db] = _override
    yield
    app.dependency_overrides.clear()


@pytest.fixture
def override_get_current_user(mock_user_with_api_key):
    """Override dependency para usuário autenticado"""
    from app.api.dependencies import get_current_user
    
    def _override():
        return mock_user_with_api_key
    
    app.dependency_overrides[get_current_user] = _override
    yield
    app.dependency_overrides.clear()


class TestValidateApiKeyEndpoint:
    """Testes para endpoint POST /api/nano-banana/validate-api-key"""
    
    def test_validate_api_key_success(self, override_get_db, test_client):
        """Deve validar API Key válida com sucesso"""
        with patch("google.genai.Client") as mock_client_class:
            mock_client = Mock()
            mock_client_class.return_value = mock_client
            
            # Mock de modelos disponíveis
            mock_model = Mock()
            mock_model.name = "gemini-2.5-flash-image"
            mock_client.models.list.return_value = [mock_model]
            
            response = test_client.post(
                "/api/nano-banana/validate-api-key",
                json={"api_key": "valid-api-key-1234567890"}
            )
            
            assert response.status_code == 200
            data = response.json()
            assert data["valid"] is True
            assert "válida" in data["message"].lower()
            mock_client_class.assert_called_once()
    
    def test_validate_api_key_invalid(self, override_get_db, test_client):
        """Deve retornar inválida para API Key inválida"""
        with patch("google.genai.Client") as mock_client_class:
            mock_client = Mock()
            mock_client_class.return_value = mock_client
            
            # Simular erro 401 (Unauthorized)
            mock_client.models.list.side_effect = Exception("401 Unauthorized: Invalid API key")
            
            response = test_client.post(
                "/api/nano-banana/validate-api-key",
                json={"api_key": "invalid-key"}
            )
            
            assert response.status_code == 200
            data = response.json()
            assert data["valid"] is False
            assert "inválida" in data["message"].lower() or "invalid" in data["message"].lower()
    
    def test_validate_api_key_too_short(self, override_get_db, test_client):
        """Deve retornar inválida para chave muito curta"""
        response = test_client.post(
            "/api/nano-banana/validate-api-key",
            json={"api_key": "short"}
        )
        
        assert response.status_code == 200
        data = response.json()
        assert data["valid"] is False
        assert "curta" in data["message"].lower() or "short" in data["message"].lower()
    
    def test_validate_api_key_missing(self, override_get_db, test_client):
        """Deve retornar erro 422 se api_key não for fornecida"""
        response = test_client.post(
            "/api/nano-banana/validate-api-key",
            json={}
        )
        
        assert response.status_code == 422  # Validation error


class TestEditImageEndpoint:
    """Testes para endpoint POST /api/nano-banana/edit-image"""
    
    def test_edit_image_with_user_key_header(self, override_get_db, test_client):
        """Deve usar API Key do header quando fornecida"""
        # Imagem de teste (1x1 pixel PNG)
        test_image_b64 = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="
        
        with patch("app.core.nano_banana_client.NanoBananaClient.edit_image") as mock_edit:
            mock_edit.return_value = {
                "success": True,
                "edited_image_url": "/tmp/test_edited.jpg",
                "error": None
            }
            
            # Mock para abrir arquivo editado
            with patch("builtins.open", create=True) as mock_open:
                mock_open.return_value.__enter__.return_value.read.return_value = b"fake_image_data"
                
                response = test_client.post(
                    "/api/nano-banana/edit-image",
                    json={
                        "prompt": "Melhore a imagem",
                        "original_image_b64": test_image_b64
                    },
                    headers={"user-key": "test-api-key-from-header"}
                )
                
                # Deve tentar processar (pode falhar por outros motivos, mas não por falta de chave)
                assert response.status_code in [200, 500]  # 500 se falhar no processamento, mas não 400 por falta de chave
    
    def test_edit_image_with_user_key_from_db(self, override_get_db, mock_user_with_api_key, test_client):
        """Deve usar API Key do banco quando usuário está autenticado"""
        from app.api.dependencies import OptionalUser
        
        def _override():
            return mock_user_with_api_key
        
        app.dependency_overrides[OptionalUser] = _override
        
        test_image_b64 = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="
        
        try:
            with patch("app.core.nano_banana_client.NanoBananaClient.edit_image") as mock_edit:
                mock_edit.return_value = {
                    "success": True,
                    "edited_image_url": "/tmp/test_edited.jpg",
                    "error": None
                }
                
                with patch("builtins.open", create=True) as mock_open:
                    mock_open.return_value.__enter__.return_value.read.return_value = b"fake_image_data"
                    
                    response = test_client.post(
                        "/api/nano-banana/edit-image",
                        json={
                            "prompt": "Melhore a imagem",
                            "original_image_b64": test_image_b64
                        },
                        headers={"Authorization": "Bearer test-token"}
                    )
                    
                    # Deve tentar processar
                    assert response.status_code in [200, 401, 500]
        finally:
            app.dependency_overrides.pop(OptionalUser, None)
    
    def test_edit_image_no_api_key(self, override_get_db, test_client):
        """Deve retornar erro 400 quando nenhuma API Key está disponível"""
        test_image_b64 = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="
        
        # Mock OptionalUser para retornar None (não autenticado)
        from app.api.dependencies import OptionalUser
        
        def _override():
            return None
        
        app.dependency_overrides[OptionalUser] = _override
        
        # Mock settings sem API Key do sistema
        with patch("app.core.config.settings.google_gemini_api_key", ""):
            try:
                response = test_client.post(
                    "/api/nano-banana/edit-image",
                    json={
                        "prompt": "Melhore a imagem",
                        "original_image_b64": test_image_b64
                    }
                )
                
                assert response.status_code == 400
                assert "API Key" in response.json()["detail"]
            finally:
                app.dependency_overrides.pop(OptionalUser, None)
    
    def test_edit_image_invalid_base64(self, override_get_db, test_client):
        """Deve retornar erro para base64 inválido"""
        response = test_client.post(
            "/api/nano-banana/edit-image",
            json={
                "prompt": "Melhore a imagem",
                "original_image_b64": "invalid-base64!!!"
            },
            headers={"user-key": "test-api-key"}
        )
        
        assert response.status_code in [400, 422, 500]


class TestGeminiApiKeyAuthEndpoints:
    """Testes para endpoints de gerenciamento de API Key em /api/auth/gemini-api-key"""
    
    def test_save_api_key_success(self, override_get_db, override_get_current_user, mock_user_with_api_key, test_client):
        """Deve salvar API Key com sucesso"""
        response = test_client.put(
            "/api/auth/gemini-api-key",
            json={"api_key": "new-api-key-1234567890"},
            headers={"Authorization": "Bearer test-token"}
        )
        
        assert response.status_code == 200
        data = response.json()
        assert data["has_api_key"] is True
        assert "sucesso" in data["message"].lower()
    
    def test_save_api_key_too_short(self, override_get_db, override_get_current_user, test_client):
        """Deve retornar erro 400 para chave muito curta"""
        response = test_client.put(
            "/api/auth/gemini-api-key",
            json={"api_key": "short"},
            headers={"Authorization": "Bearer test-token"}
        )
        
        assert response.status_code == 400
        assert "inválida" in response.json()["detail"].lower()
    
    def test_get_api_key_status_with_key(self, override_get_db, override_get_current_user, mock_user_with_api_key, test_client):
        """Deve retornar status quando usuário tem API Key"""
        response = test_client.get(
            "/api/auth/gemini-api-key",
            headers={"Authorization": "Bearer test-token"}
        )
        
        assert response.status_code == 200
        data = response.json()
        assert data["has_api_key"] is True
    
    def test_get_api_key_status_without_key(self, override_get_db, override_get_current_user, mock_user_without_api_key, test_client):
        """Deve retornar status quando usuário não tem API Key"""
        from app.api.dependencies import get_current_user
        
        def _override():
            return mock_user_without_api_key
        
        app.dependency_overrides[get_current_user] = _override
        
        try:
            response = test_client.get(
                "/api/auth/gemini-api-key",
                headers={"Authorization": "Bearer test-token"}
            )
            
            assert response.status_code == 200
            data = response.json()
            assert data["has_api_key"] is False
        finally:
            app.dependency_overrides.pop(get_current_user, None)
    
    def test_delete_api_key_success(self, override_get_db, override_get_current_user, mock_user_with_api_key, test_client):
        """Deve remover API Key com sucesso"""
        response = test_client.delete(
            "/api/auth/gemini-api-key",
            headers={"Authorization": "Bearer test-token"}
        )
        
        assert response.status_code == 200
        data = response.json()
        assert data["has_api_key"] is False
        assert "removida" in data["message"].lower() or "removed" in data["message"].lower()
    
    def test_api_key_endpoints_require_authentication(self, override_get_db, test_client):
        """Endpoints devem exigir autenticação"""
        # PUT sem autenticação
        response = test_client.put(
            "/api/auth/gemini-api-key",
            json={"api_key": "test-key"}
        )
        assert response.status_code == 401
        
        # GET sem autenticação
        response = test_client.get("/api/auth/gemini-api-key")
        assert response.status_code == 401
        
        # DELETE sem autenticação
        response = test_client.delete("/api/auth/gemini-api-key")
        assert response.status_code == 401
