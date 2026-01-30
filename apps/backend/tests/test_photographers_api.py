"""Testes para API de fotógrafos (página por nick: registraae.com/nick)"""

import pytest
from uuid import uuid4
from datetime import datetime, timedelta

from app.models.album import Album, AlbumStatus
from app.models.user import User, UserRole


class TestPhotographersBySlug:
    """Testes para GET /api/photographers/by-slug/{slug}"""

    def test_get_photographer_by_slug_success(self, client, sample_photographer):
        """Retorna perfil do fotógrafo pelo nick (slug)"""
        response = client.get("/api/photographers/by-slug/photographer")
        assert response.status_code == 200
        data = response.json()
        assert data["email"] == sample_photographer.email
        assert data["slug"] == "photographer"
        assert "id" in data

    def test_get_photographer_by_slug_not_found(self, client):
        """Retorna 404 quando slug não existe"""
        response = client.get("/api/photographers/by-slug/nickinexistente")
        assert response.status_code == 404
        assert "Fotógrafo não encontrado" in response.json()["detail"]

    def test_get_photographer_by_slug_client_not_found(self, client, db_session):
        """Retorna 404 quando slug é de usuário cliente (não fotógrafo)"""
        client_user = User(
            id=uuid4(),
            email="cliente@example.com",
            password_hash="hash",
            role=UserRole.CLIENT,
            slug="cliente",
        )
        db_session.add(client_user)
        db_session.commit()

        response = client.get("/api/photographers/by-slug/cliente")
        assert response.status_code == 404
        assert "Fotógrafo não encontrado" in response.json()["detail"]


class TestPhotographersAlbumsBySlug:
    """Testes para GET /api/photographers/by-slug/{slug}/albums"""

    def test_list_photographer_albums_by_slug_success(self, client, sample_photographer, sample_album):
        """Retorna álbuns publicados do fotógrafo pelo slug"""
        response = client.get("/api/photographers/by-slug/photographer/albums")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        assert len(data) >= 1
        album = next((a for a in data if a["name"] == sample_album.name), None)
        assert album is not None
        assert album["photographer_id"] == str(sample_photographer.id)
        assert "photographer_slug" in album

    def test_list_photographer_albums_by_slug_only_published(
        self, client, db_session, sample_photographer
    ):
        """Retorna apenas álbuns publicados (não rascunho)"""
        album_draft = Album(
            id=uuid4(),
            photographer_id=sample_photographer.id,
            name="Draft Album",
            date=datetime.now(),
            status=AlbumStatus.DRAFT,
        )
        db_session.add(album_draft)
        db_session.commit()

        response = client.get("/api/photographers/by-slug/photographer/albums")
        assert response.status_code == 200
        data = response.json()
        assert not any(a["name"] == "Draft Album" for a in data)

    def test_list_photographer_albums_by_slug_not_found(self, client):
        """Retorna 404 quando slug não existe"""
        response = client.get("/api/photographers/by-slug/nickinexistente/albums")
        assert response.status_code == 404
        assert "Fotógrafo não encontrado" in response.json()["detail"]


class TestPhotographersById:
    """Testes para GET /api/photographers/{id} e /albums (por UUID)"""

    def test_get_photographer_by_id_success(self, client, sample_photographer):
        """Retorna perfil do fotógrafo por UUID"""
        response = client.get(f"/api/photographers/{sample_photographer.id}")
        assert response.status_code == 200
        data = response.json()
        assert data["email"] == sample_photographer.email
        assert data["slug"] == "photographer"

    def test_get_photographer_by_id_not_found(self, client):
        """Retorna 404 quando UUID não existe"""
        response = client.get(f"/api/photographers/{uuid4()}")
        assert response.status_code == 404

    def test_get_photographer_albums_by_id_success(self, client, sample_photographer, sample_album):
        """Retorna álbuns publicados do fotógrafo por UUID"""
        response = client.get(f"/api/photographers/{sample_photographer.id}/albums")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        assert len(data) >= 1
        assert "photographer_slug" in data[0]
