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
        from app.models.user import User, UserRole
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
