"""Testes para rotas da API"""

import pytest
from uuid import uuid4
from datetime import datetime, timedelta

from app.models.event import Event, EventStatus
from app.models.user import User, UserRole


class TestHealthEndpoint:
    """Testes para endpoint de health"""

    def test_health_check(self, client):
        """Testa health check"""
        response = client.get("/health")
        assert response.status_code == 200
        assert response.json() == {"status": "ok"}


class TestRootEndpoint:
    """Testes para endpoint root"""

    def test_root(self, client):
        """Testa endpoint root"""
        response = client.get("/")
        assert response.status_code == 200
        assert "message" in response.json()
        assert "Photo Events Platform API" in response.json()["message"]


class TestEventsEndpoint:
    """Testes para endpoints de eventos"""

    def test_list_events_empty(self, client):
        """Testa listagem de eventos vazia"""
        response = client.get("/api/events")
        assert response.status_code == 200
        assert response.json() == []

    def test_list_events(self, client, sample_event):
        """Testa listagem de eventos"""
        response = client.get("/api/events")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        assert len(data) >= 1

        # Verificar estrutura do evento (inclui photographer_slug para link registraae.com/nick)
        event = data[0]
        assert "id" in event
        assert "name" in event
        assert "date" in event
        assert "status" in event
        assert "photographer_id" in event
        assert "photographer_slug" in event
        assert "created_at" in event

    def test_list_events_with_pagination(self, client, db_session, sample_photographer):
        """Testa listagem com paginação"""
        # Criar múltiplos eventos
        for i in range(5):
            event = Event(
                id=uuid4(),
                photographer_id=sample_photographer.id,
                name=f"Event {i}",
                date=datetime.now(),
                status=EventStatus.PUBLISHED,
            )
            db_session.add(event)
        db_session.commit()

        # Testar paginação
        response = client.get("/api/events?skip=0&limit=2")
        assert response.status_code == 200
        data = response.json()
        assert len(data) == 2

        response = client.get("/api/events?skip=2&limit=2")
        assert response.status_code == 200
        data = response.json()
        assert len(data) == 2

    def test_get_event_by_id(self, client, sample_event):
        """Testa obtenção de evento por ID"""
        response = client.get(f"/api/events/{sample_event.id}")
        assert response.status_code == 200
        data = response.json()

        assert data["id"] == str(sample_event.id)
        assert data["name"] == sample_event.name
        assert "date" in data
        assert "status" in data
        assert "photographer_id" in data
        assert "created_at" in data

    def test_get_event_not_found(self, client):
        """Testa obtenção de evento inexistente"""
        fake_id = uuid4()
        response = client.get(f"/api/events/{fake_id}")
        assert response.status_code == 404
        assert "detail" in response.json()
        assert "não encontrado" in response.json()["detail"].lower()

    def test_get_event_invalid_uuid(self, client):
        """Testa obtenção com UUID inválido"""
        response = client.get("/api/events/invalid-uuid")
        assert response.status_code == 422  # Validation error
        assert "ID de evento inválido" in response.json()["detail"]

    def test_create_event_unauthorized(self, client):
        """Testa criação de evento sem autenticação"""
        event_data = {
            "name": "New Event",
            "date": (datetime.now() + timedelta(days=30)).isoformat(),
            "status": "PUBLISHED",
        }
        response = client.post("/api/events/", json=event_data)
        assert response.status_code == 401  # Unauthorized

    def test_create_event_success(self, client, sample_photographer_token):
        """Testa criação de evento com sucesso"""
        event_data = {
            "name": "New Event",
            "date": (datetime.now() + timedelta(days=30)).isoformat(),
            "status": "PUBLISHED",
            "location": "Test Location",
        }
        response = client.post(
            "/api/events/",
            json=event_data,
            headers={"Authorization": f"Bearer {sample_photographer_token}"},
        )
        assert response.status_code == 201
        data = response.json()
        assert data["name"] == "New Event"
        assert data["location"] == "Test Location"

    def test_update_event_invalid_uuid(self, client, sample_photographer_token):
        """Testa atualização com UUID inválido"""
        update_data = {"name": "Updated Event"}
        response = client.put(
            "/api/events/invalid-uuid",
            json=update_data,
            headers={"Authorization": f"Bearer {sample_photographer_token}"},
        )
        assert response.status_code == 422
        assert "ID de evento inválido" in response.json()["detail"]

    def test_update_event_not_found(self, client, sample_photographer_token):
        """Testa atualização de evento inexistente"""
        fake_id = uuid4()
        update_data = {"name": "Updated Event"}
        response = client.put(
            f"/api/events/{fake_id}",
            json=update_data,
            headers={"Authorization": f"Bearer {sample_photographer_token}"},
        )
        assert response.status_code == 404
        assert "não encontrado" in response.json()["detail"].lower()

    def test_update_event_not_owner(self, client, db_session, sample_photographer):
        """Testa atualização de evento por fotógrafo que não é dono"""
        # Criar outro fotógrafo
        from app.core.auth import create_access_token

        other_photographer = User(
            id=uuid4(),
            email="other@example.com",
            password_hash="hashed",
            role=UserRole.PHOTOGRAPHER,
        )
        db_session.add(other_photographer)
        db_session.commit()

        other_token = create_access_token({"sub": str(other_photographer.id)})

        # Criar evento pertencente ao sample_photographer (não ao other_photographer)
        event = Event(
            id=uuid4(),
            photographer_id=sample_photographer.id,
            name="Original Event",
            date=datetime.now(),
            status=EventStatus.PUBLISHED,
        )
        db_session.add(event)
        db_session.commit()

        # Tentar atualizar com outro fotógrafo
        update_data = {"name": "Updated Event"}
        response = client.put(
            f"/api/events/{event.id}",
            json=update_data,
            headers={"Authorization": f"Bearer {other_token}"},
        )
        assert response.status_code == 404
        assert (
            "não encontrado" in response.json()["detail"].lower()
            or "não pertence" in response.json()["detail"].lower()
        )

    def test_update_event_success(self, client, sample_event, sample_photographer_token):
        """Testa atualização de evento com sucesso"""
        update_data = {
            "name": "Updated Event Name",
            "location": "Updated Location",
        }
        response = client.put(
            f"/api/events/{sample_event.id}",
            json=update_data,
            headers={"Authorization": f"Bearer {sample_photographer_token}"},
        )
        assert response.status_code == 200
        data = response.json()
        assert data["name"] == "Updated Event Name"
        assert data["location"] == "Updated Location"


class TestAdminEndpoint:
    """Testes para API de administração (apenas role ADMIN)."""

    def test_list_users_unauthorized(self, client):
        """Listar usuários sem token retorna 401"""
        response = client.get("/api/admin/users")
        assert response.status_code == 401

    def test_list_users_forbidden(self, client, sample_photographer_token):
        """Fotógrafo não pode listar usuários (403)"""
        response = client.get(
            "/api/admin/users",
            headers={"Authorization": f"Bearer {sample_photographer_token}"},
        )
        assert response.status_code == 403

    def test_list_users_success(self, client, sample_admin_token, sample_user, sample_photographer):
        """Admin pode listar usuários com paginação"""
        response = client.get(
            "/api/admin/users",
            headers={"Authorization": f"Bearer {sample_admin_token}"},
        )
        assert response.status_code == 200
        data = response.json()
        assert "items" in data
        assert "total" in data
        assert "skip" in data
        assert "limit" in data
        assert data["total"] >= 2
        assert len(data["items"]) >= 2
        user = next((u for u in data["items"] if u["email"] == sample_user.email), None)
        assert user is not None
        assert "id" in user
        assert "email" in user
        assert "role" in user
        assert "is_blocked" in user
        assert "block_reason" in user
        assert "created_at" in user

    def test_list_users_with_filters(self, client, sample_admin_token, sample_photographer):
        """Admin pode filtrar por role e search_email"""
        response = client.get(
            "/api/admin/users?role=PHOTOGRAPHER&search_email=photographer",
            headers={"Authorization": f"Bearer {sample_admin_token}"},
        )
        assert response.status_code == 200
        data = response.json()
        assert data["total"] >= 1
        assert all(u["role"] == "PHOTOGRAPHER" for u in data["items"])
        assert all("photographer" in u["email"].lower() for u in data["items"])

    def test_get_user_unauthorized(self, client, sample_user):
        """Obter usuário por ID sem token retorna 401"""
        response = client.get(f"/api/admin/users/{sample_user.id}")
        assert response.status_code == 401

    def test_get_user_forbidden(self, client, sample_user, sample_photographer_token):
        """Fotógrafo não pode obter usuário por ID (403)"""
        response = client.get(
            f"/api/admin/users/{sample_user.id}",
            headers={"Authorization": f"Bearer {sample_photographer_token}"},
        )
        assert response.status_code == 403

    def test_get_user_success(self, client, sample_admin_token, sample_user):
        """Admin pode obter usuário por ID"""
        response = client.get(
            f"/api/admin/users/{sample_user.id}",
            headers={"Authorization": f"Bearer {sample_admin_token}"},
        )
        assert response.status_code == 200
        data = response.json()
        assert data["id"] == str(sample_user.id)
        assert data["email"] == sample_user.email
        assert data["role"] == sample_user.role.value
        assert "is_blocked" in data
        assert "block_reason" in data

    def test_get_user_not_found(self, client, sample_admin_token):
        """Admin obtendo usuário inexistente retorna 404"""
        fake_id = uuid4()
        response = client.get(
            f"/api/admin/users/{fake_id}",
            headers={"Authorization": f"Bearer {sample_admin_token}"},
        )
        assert response.status_code == 404

    def test_update_user_block_success(self, client, sample_admin_token, sample_user):
        """Admin pode bloquear usuário"""
        response = client.patch(
            f"/api/admin/users/{sample_user.id}",
            json={"is_blocked": True, "block_reason": "Teste de bloqueio"},
            headers={"Authorization": f"Bearer {sample_admin_token}"},
        )
        assert response.status_code == 200
        data = response.json()
        assert data["is_blocked"] is True
        assert data["block_reason"] == "Teste de bloqueio"

    def test_update_user_block_unblock(self, client, sample_admin_token, sample_user, db_session):
        """Admin pode desbloquear usuário"""
        sample_user.is_blocked = True
        sample_user.block_reason = "Motivo"
        db_session.commit()
        db_session.refresh(sample_user)
        response = client.patch(
            f"/api/admin/users/{sample_user.id}",
            json={"is_blocked": False, "block_reason": ""},
            headers={"Authorization": f"Bearer {sample_admin_token}"},
        )
        assert response.status_code == 200
        data = response.json()
        assert data["is_blocked"] is False
        assert data["block_reason"] is None or data["block_reason"] == ""

    def test_update_user_block_self_forbidden(self, client, sample_admin_token, sample_admin):
        """Admin não pode bloquear a si mesmo"""
        response = client.patch(
            f"/api/admin/users/{sample_admin.id}",
            json={"is_blocked": True},
            headers={"Authorization": f"Bearer {sample_admin_token}"},
        )
        assert response.status_code == 400
        assert "si mesmo" in response.json()["detail"].lower()

    def test_update_user_block_other_admin_forbidden(self, client, db_session, sample_admin_token):
        """Admin não pode alterar bloqueio de outro administrador"""
        other_admin = User(
            id=uuid4(),
            email="admin2@example.com",
            password_hash="hash",
            role=UserRole.ADMIN,
        )
        db_session.add(other_admin)
        db_session.commit()
        response = client.patch(
            f"/api/admin/users/{other_admin.id}",
            json={"is_blocked": True},
            headers={"Authorization": f"Bearer {sample_admin_token}"},
        )
        assert response.status_code == 400
        assert "administrador" in response.json()["detail"].lower()

    def test_update_user_block_not_found(self, client, sample_admin_token):
        """Atualizar bloqueio de usuário inexistente retorna 404"""
        fake_id = uuid4()
        response = client.patch(
            f"/api/admin/users/{fake_id}",
            json={"is_blocked": True},
            headers={"Authorization": f"Bearer {sample_admin_token}"},
        )
        assert response.status_code == 404

    def test_delete_user_unauthorized(self, client, sample_user):
        """Excluir usuário sem token retorna 401"""
        response = client.delete(f"/api/admin/users/{sample_user.id}")
        assert response.status_code == 401

    def test_delete_user_success(self, client, sample_admin_token, db_session):
        """Admin pode excluir usuário (cliente)"""
        user_to_delete = User(
            id=uuid4(),
            email="delete-me@example.com",
            password_hash="hash",
            role=UserRole.CLIENT,
        )
        db_session.add(user_to_delete)
        db_session.commit()
        response = client.delete(
            f"/api/admin/users/{user_to_delete.id}",
            headers={"Authorization": f"Bearer {sample_admin_token}"},
        )
        assert response.status_code == 204
        # Verificar que usuário foi removido
        from app.repositories.user_repository import UserRepository
        repo = UserRepository(db_session)
        assert repo.get_by_id(user_to_delete.id) is None

    def test_delete_user_self_forbidden(self, client, sample_admin_token, sample_admin):
        """Admin não pode excluir a si mesmo"""
        response = client.delete(
            f"/api/admin/users/{sample_admin.id}",
            headers={"Authorization": f"Bearer {sample_admin_token}"},
        )
        assert response.status_code == 400
        assert "si mesmo" in response.json()["detail"].lower()

    def test_delete_user_other_admin_forbidden(self, client, db_session, sample_admin_token):
        """Admin não pode excluir outro administrador"""
        other_admin = User(
            id=uuid4(),
            email="admin2@example.com",
            password_hash="hash",
            role=UserRole.ADMIN,
        )
        db_session.add(other_admin)
        db_session.commit()
        response = client.delete(
            f"/api/admin/users/{other_admin.id}",
            headers={"Authorization": f"Bearer {sample_admin_token}"},
        )
        assert response.status_code == 400
        assert "administrador" in response.json()["detail"].lower()

    def test_delete_user_not_found(self, client, sample_admin_token):
        """Excluir usuário inexistente retorna 404"""
        fake_id = uuid4()
        response = client.delete(
            f"/api/admin/users/{fake_id}",
            headers={"Authorization": f"Bearer {sample_admin_token}"},
        )
        assert response.status_code == 404

    def test_get_storage_unauthorized(self, client):
        """Estatísticas de armazenamento sem token retorna 401"""
        response = client.get("/api/admin/storage")
        assert response.status_code == 401

    def test_get_storage_forbidden(self, client, sample_photographer_token):
        """Fotógrafo não pode acessar estatísticas (403)"""
        response = client.get(
            "/api/admin/storage",
            headers={"Authorization": f"Bearer {sample_photographer_token}"},
        )
        assert response.status_code == 403

    def test_get_storage_success(self, client, sample_admin_token, sample_user, sample_photographer, sample_event, sample_photo):
        """Admin pode obter estatísticas de armazenamento"""
        response = client.get(
            "/api/admin/storage",
            headers={"Authorization": f"Bearer {sample_admin_token}"},
        )
        assert response.status_code == 200
        data = response.json()
        assert "total_users" in data
        assert "total_events" in data
        assert "total_photos" in data
        assert "by_photographer" in data
        assert data["total_users"] >= 2
        assert data["total_events"] >= 1
        assert data["total_photos"] >= 1
        assert isinstance(data["by_photographer"], list)