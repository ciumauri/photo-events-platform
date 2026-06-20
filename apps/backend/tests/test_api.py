"""Testes para rotas da API"""

import pytest
from uuid import uuid4
from datetime import datetime, timedelta, timezone

from app.models.album import Album, AlbumStatus
from app.models.user import User, UserRole


class TestHealthEndpoint:
    """Testes para endpoint de health"""

    def test_health_check(self, client):
        """Testa health check"""
        response = client.get("/health")
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "ok"
        assert "email" in data
        assert "configured" in data["email"]


class TestRootEndpoint:
    """Testes para endpoint root"""

    def test_root(self, client):
        """Testa endpoint root"""
        response = client.get("/")
        assert response.status_code == 200
        assert "message" in response.json()
        assert "Photo Events Platform API" in response.json()["message"]


class TestAlbumsEndpoint:
    """Testes para endpoints de álbuns"""

    def test_list_albums_empty(self, client):
        """Testa listagem de álbuns vazia"""
        response = client.get("/api/albums")
        assert response.status_code == 200
        assert response.json() == {"items": [], "total": 0, "skip": 0, "limit": 24}

    def test_list_album_categories(self, client):
        """Lista opções de categoria (slug, label, enum) definidas no backend."""
        response = client.get("/api/albums/categories")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        assert len(data) >= 50
        first = data[0]
        assert set(first.keys()) == {"value", "label", "category"}
        orientacao = next(x for x in data if x["value"] == "orientacao")
        assert orientacao["label"] == "Orientação"
        assert orientacao["category"] == "CORRIDA"
        festival = next(x for x in data if x["value"] == "festival")
        assert festival["category"] == "FESTIVAL"
        mountain_bike = next(x for x in data if x["value"] == "mountain-bike")
        assert mountain_bike["category"] == "CORRIDA"
        assert all(x["category"] != "OUTRO" for x in data)

    def test_create_album_with_category_slug(self, client, sample_photographer_token):
        """Persiste o slug exato da opção (ex.: mountain-bike) e deriva o enum."""
        response = client.post(
            "/api/albums/",
            json={
                "name": "MTB",
                "date": datetime.now(timezone.utc).isoformat(),
                "status": "PUBLISHED",
                "category_slug": "mountain-bike",
                "price_per_photo": 1,
            },
            headers={"Authorization": f"Bearer {sample_photographer_token}"},
        )
        assert response.status_code == 201
        data = response.json()
        assert data["category"] == "CORRIDA"
        assert data["category_slug"] == "mountain-bike"

    def test_create_album_rejects_outro_only(self, client, sample_photographer_token):
        response = client.post(
            "/api/albums/",
            json={
                "name": "X",
                "date": datetime.now(timezone.utc).isoformat(),
                "status": "PUBLISHED",
                "category": "OUTRO",
            },
            headers={"Authorization": f"Bearer {sample_photographer_token}"},
        )
        assert response.status_code == 400

    def test_create_album_requires_category_or_slug(self, client, sample_photographer_token):
        response = client.post(
            "/api/albums/",
            json={
                "name": "Sem categoria",
                "date": datetime.now(timezone.utc).isoformat(),
                "status": "PUBLISHED",
            },
            headers={"Authorization": f"Bearer {sample_photographer_token}"},
        )
        assert response.status_code == 400

    def test_list_albums(self, client, sample_album):
        """Testa listagem de álbuns"""
        response = client.get("/api/albums")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, dict)
        assert "items" in data
        assert "total" in data
        assert len(data["items"]) >= 1
        assert all(item.get("visible_in_public_list") for item in data["items"])

        # Verificar estrutura do álbum (inclui photographer_slug para link registraae.com/nick)
        album = data["items"][0]
        assert "id" in album
        assert "name" in album
        assert "date" in album
        assert "status" in album
        assert "photographer_id" in album
        assert "photographer_slug" in album
        assert "created_at" in album

    def test_list_album_facets(self, client, sample_album, db_session, sample_photographer):
        """Facets da vitrine pública não deve falhar com category_slug preenchido."""
        from app.models.album import AlbumCategory

        sample_album.category_slug = "futebol"
        sample_album.category = AlbumCategory.FUTEBOL
        sample_album.location = "São Paulo"
        db_session.commit()

        response = client.get("/api/albums/facets")
        assert response.status_code == 200
        data = response.json()
        assert "futebol" in data["category_slugs"]
        assert "São Paulo" in data["locations"]

    def test_list_albums_excludes_hidden_from_public_list(
        self, client, db_session, sample_photographer
    ):
        public_id = uuid4()
        hidden_id = uuid4()
        db_session.add_all(
            [
                Album(
                    id=public_id,
                    photographer_id=sample_photographer.id,
                    name="Público",
                    date=datetime.now(timezone.utc),
                    status=AlbumStatus.PUBLISHED,
                    visible_in_public_list=True,
                ),
                Album(
                    id=hidden_id,
                    photographer_id=sample_photographer.id,
                    name="Só link",
                    date=datetime.now(timezone.utc),
                    status=AlbumStatus.PUBLISHED,
                    visible_in_public_list=False,
                ),
            ]
        )
        db_session.commit()

        response = client.get("/api/albums")
        assert response.status_code == 200
        ids = {item["id"] for item in response.json()["items"]}
        assert str(public_id) in ids
        assert str(hidden_id) not in ids

        by_link = client.get(f"/api/albums/{hidden_id}")
        assert by_link.status_code == 200
        assert by_link.json()["name"] == "Só link"

    def test_get_draft_album_hidden_from_anonymous(self, client, db_session, sample_photographer):
        draft_id = uuid4()
        db_session.add(
            Album(
                id=draft_id,
                photographer_id=sample_photographer.id,
                name="Rascunho",
                date=datetime.now(timezone.utc),
                status=AlbumStatus.DRAFT,
                visible_in_public_list=False,
            )
        )
        db_session.commit()

        response = client.get(f"/api/albums/{draft_id}")
        assert response.status_code == 404

    def test_list_albums_with_pagination(self, client, db_session, sample_photographer):
        """Testa listagem com paginação"""
        # Criar múltiplos álbuns
        for i in range(5):
            album = Album(
                id=uuid4(),
                photographer_id=sample_photographer.id,
                name=f"Album {i}",
                date=datetime.now(),
                status=AlbumStatus.PUBLISHED,
                visible_in_public_list=True,
            )
            db_session.add(album)
        db_session.commit()

        # Testar paginação
        response = client.get("/api/albums?skip=0&limit=2")
        assert response.status_code == 200
        data = response.json()
        assert len(data["items"]) == 2
        assert data["total"] >= 5

        response = client.get("/api/albums?skip=2&limit=2")
        assert response.status_code == 200
        data = response.json()
        assert len(data["items"]) == 2

    def test_get_album_by_id(self, client, sample_album):
        """Testa obtenção de álbum por ID"""
        response = client.get(f"/api/albums/{sample_album.id}")
        assert response.status_code == 200
        data = response.json()

        assert data["id"] == str(sample_album.id)
        assert data["name"] == sample_album.name
        assert "date" in data
        assert "status" in data
        assert "photographer_id" in data
        assert "created_at" in data

    def test_get_album_not_found(self, client):
        """Testa obtenção de álbum inexistente"""
        fake_id = uuid4()
        response = client.get(f"/api/albums/{fake_id}")
        assert response.status_code == 404
        assert "detail" in response.json()
        assert "não encontrado" in response.json()["detail"].lower()

    def test_get_album_invalid_uuid(self, client):
        """Testa obtenção com UUID inválido"""
        response = client.get("/api/albums/invalid-uuid")
        assert response.status_code == 422  # Validation error
        assert "ID de álbum inválido" in response.json()["detail"]

    def test_create_album_unauthorized(self, client):
        """Testa criação de álbum sem autenticação"""
        album_data = {
            "name": "New Album",
            "date": (datetime.now() + timedelta(days=30)).isoformat(),
            "status": "PUBLISHED",
        }
        response = client.post("/api/albums/", json=album_data)
        assert response.status_code == 401  # Unauthorized

    def test_create_album_success(self, client, sample_photographer_token):
        """Testa criação de álbum com sucesso"""
        album_data = {
            "name": "New Album",
            "date": (datetime.now() + timedelta(days=30)).isoformat(),
            "status": "PUBLISHED",
            "location": "Test Location",
            "category_slug": "futebol",
            "price_per_photo": 1,
        }
        response = client.post(
            "/api/albums/",
            json=album_data,
            headers={"Authorization": f"Bearer {sample_photographer_token}"},
        )
        assert response.status_code == 201
        data = response.json()
        assert data["name"] == "New Album"
        assert data["location"] == "Test Location"
        assert data.get("visible_in_public_list") is False

    def test_new_album_not_in_public_list_but_in_mine(self, client, sample_photographer_token):
        """Álbum novo fica oculto na listagem pública até ativar o switch."""
        response = client.post(
            "/api/albums/",
            json={
                "name": "Oculto",
                "date": datetime.now(timezone.utc).isoformat(),
                "status": "PUBLISHED",
                "category_slug": "futebol",
                "price_per_photo": 1,
            },
            headers={"Authorization": f"Bearer {sample_photographer_token}"},
        )
        assert response.status_code == 201
        album_id = response.json()["id"]

        pub = client.get("/api/albums")
        assert pub.status_code == 200
        assert not any(a["id"] == album_id for a in pub.json()["items"])

        mine = client.get(
            "/api/albums/mine",
            headers={"Authorization": f"Bearer {sample_photographer_token}"},
        )
        assert mine.status_code == 200
        assert any(a["id"] == album_id for a in mine.json())

    def test_create_album_persists_category(self, client, sample_photographer_token):
        """Categoria enviada como enum da API é persistida na resposta"""
        album_data = {
            "name": "Album Futebol",
            "date": (datetime.now() + timedelta(days=30)).isoformat(),
            "status": "PUBLISHED",
            "category": "FUTEBOL",
            "price_per_photo": 1,
        }
        response = client.post(
            "/api/albums/",
            json=album_data,
            headers={"Authorization": f"Bearer {sample_photographer_token}"},
        )
        assert response.status_code == 201
        assert response.json()["category"] == "FUTEBOL"

    def test_update_album_invalid_uuid(self, client, sample_photographer_token):
        """Testa atualização com UUID inválido"""
        update_data = {"name": "Updated Album"}
        response = client.put(
            "/api/albums/invalid-uuid",
            json=update_data,
            headers={"Authorization": f"Bearer {sample_photographer_token}"},
        )
        assert response.status_code == 422
        assert "ID de álbum inválido" in response.json()["detail"]

    def test_update_album_not_found(self, client, sample_photographer_token):
        """Testa atualização de álbum inexistente"""
        fake_id = uuid4()
        update_data = {"name": "Updated Album"}
        response = client.put(
            f"/api/albums/{fake_id}",
            json=update_data,
            headers={"Authorization": f"Bearer {sample_photographer_token}"},
        )
        assert response.status_code == 404
        assert "não encontrado" in response.json()["detail"].lower()

    def test_update_album_not_owner(self, client, db_session, sample_photographer):
        """Testa atualização de álbum por fotógrafo que não é dono"""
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

        # Criar álbum pertencente ao sample_photographer (não ao other_photographer)
        album = Album(
            id=uuid4(),
            photographer_id=sample_photographer.id,
            name="Original Album",
            date=datetime.now(),
            status=AlbumStatus.PUBLISHED,
        )
        db_session.add(album)
        db_session.commit()

        # Tentar atualizar com outro fotógrafo
        update_data = {"name": "Updated Album"}
        response = client.put(
            f"/api/albums/{album.id}",
            json=update_data,
            headers={"Authorization": f"Bearer {other_token}"},
        )
        assert response.status_code == 404
        assert (
            "não encontrado" in response.json()["detail"].lower()
            or "não pertence" in response.json()["detail"].lower()
        )

    def test_update_album_success(self, client, sample_album, sample_photographer_token):
        """Testa atualização de álbum com sucesso"""
        update_data = {
            "name": "Updated Album Name",
            "location": "Updated Location",
        }
        response = client.put(
            f"/api/albums/{sample_album.id}",
            json=update_data,
            headers={"Authorization": f"Bearer {sample_photographer_token}"},
        )
        assert response.status_code == 200
        data = response.json()
        assert data["name"] == "Updated Album Name"
        assert data["location"] == "Updated Location"

    def test_list_subalbums_includes_draft_folders_for_event_member(
        self, client, db_session, sample_photographer, sample_photographer_token
    ):
        """Fotógrafo aprovado no evento deve ver pastas em rascunho do álbum raiz."""
        from app.models.event import Event
        from app.models.event_member import EventMember

        organizer = User(
            id=uuid4(),
            email="organizer-subalbums@example.com",
            password_hash="hashed",
            role=UserRole.PHOTOGRAPHER,
            slug="organizer-subalbums",
        )
        db_session.add(organizer)
        db_session.flush()

        event = Event(
            id=uuid4(),
            organizer_id=organizer.id,
            name="Evento pastas",
            start_date=datetime.now(timezone.utc) + timedelta(days=5),
            status=AlbumStatus.PUBLISHED,
            accepts_enrollments=True,
        )
        db_session.add(event)
        db_session.flush()

        root_album = Album(
            id=uuid4(),
            event_id=event.id,
            photographer_id=organizer.id,
            name="Álbum raiz",
            date=datetime.now(timezone.utc) + timedelta(days=5),
            status=AlbumStatus.DRAFT,
            allows_subalbums=True,
            price_per_photo=10.0,
        )
        db_session.add(root_album)
        db_session.flush()

        folder_a = Album(
            id=uuid4(),
            event_id=event.id,
            photographer_id=organizer.id,
            name="Pasta 1",
            date=datetime.now(timezone.utc) + timedelta(days=5),
            status=AlbumStatus.DRAFT,
            parent_album_id=root_album.id,
            allows_subalbums=False,
            price_per_photo=10.0,
        )
        folder_b = Album(
            id=uuid4(),
            event_id=event.id,
            photographer_id=organizer.id,
            name="Pasta 2",
            date=datetime.now(timezone.utc) + timedelta(days=6),
            status=AlbumStatus.DRAFT,
            parent_album_id=root_album.id,
            allows_subalbums=False,
            price_per_photo=10.0,
        )
        db_session.add_all([folder_a, folder_b])
        db_session.flush()

        db_session.add(
            EventMember(
                event_id=event.id,
                user_id=sample_photographer.id,
                invited_by=organizer.id,
            )
        )
        db_session.flush()

        response = client.get(
            f"/api/albums/{root_album.id}/subalbums",
            headers={"Authorization": f"Bearer {sample_photographer_token}"},
        )
        assert response.status_code == 200
        names = {item["name"] for item in response.json()}
        assert names == {"Pasta 1", "Pasta 2"}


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

    def test_delete_user_with_checkout_session(
        self, client, sample_admin_token, db_session, sample_user, sample_album, sample_photo
    ):
        """Admin pode excluir usuário mesmo com sessão de checkout ligada ao pedido."""
        from decimal import Decimal

        from app.models.order import Order, OrderItem, OrderStatus
        from app.models.photo_checkout_session import PhotoCheckoutSession, PhotoCheckoutStatus

        order = Order(
            id=uuid4(),
            user_id=sample_user.id,
            album_id=sample_album.id,
            total_amount=Decimal("10.00"),
            status=OrderStatus.PAID,
        )
        db_session.add(order)
        db_session.flush()
        db_session.add(
            OrderItem(
                id=uuid4(),
                order_id=order.id,
                photo_id=sample_photo.id,
                price=Decimal("10.00"),
            )
        )
        db_session.add(
            PhotoCheckoutSession(
                id=uuid4(),
                customer_email=sample_user.email,
                user_id=sample_user.id,
                album_id=sample_album.id,
                items_json='[{"photo_id":"x","price":"10.00"}]',
                expected_total=Decimal("10.00"),
                order_id=order.id,
                status=PhotoCheckoutStatus.FULFILLED.value,
            )
        )
        db_session.commit()

        response = client.delete(
            f"/api/admin/users/{sample_user.id}",
            headers={"Authorization": f"Bearer {sample_admin_token}"},
        )
        assert response.status_code == 204

        from app.repositories.user_repository import UserRepository

        repo = UserRepository(db_session)
        assert repo.get_by_id(sample_user.id) is None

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

    def test_get_storage_success(self, client, sample_admin_token, sample_user, sample_photographer, sample_album, sample_photo):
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

    def test_get_stripe_settings_unauthorized(self, client):
        response = client.get("/api/admin/stripe-settings")
        assert response.status_code == 401

    def test_get_stripe_settings_forbidden(self, client, sample_photographer_token):
        response = client.get(
            "/api/admin/stripe-settings",
            headers={"Authorization": f"Bearer {sample_photographer_token}"},
        )
        assert response.status_code == 403

    def test_get_stripe_settings_success(self, client, sample_admin_token):
        response = client.get(
            "/api/admin/stripe-settings",
            headers={"Authorization": f"Bearer {sample_admin_token}"},
        )
        assert response.status_code == 200
        data = response.json()
        assert data["stripe_mode"] in ("live", "test")
        assert "live_secret_configured" in data
        assert "test_secret_configured" in data
        assert "commission_tiers" in data
        assert len(data["commission_tiers"]) >= 1

    def test_patch_stripe_settings_success(self, client, sample_admin_token, db_session):
        from app.models.platform_stripe_settings import PlatformStripeSettings
        from app.core.secret_crypto import decrypt_secret

        response = client.patch(
            "/api/admin/stripe-settings",
            json={
                "stripe_mode": "test",
                "stripe_test_publishable_key": "pk_test_abc",
                "stripe_test_secret": "sk_test_secret123",
                "stripe_live_publishable_key": "pk_live_xyz",
            },
            headers={"Authorization": f"Bearer {sample_admin_token}"},
        )
        assert response.status_code == 200
        data = response.json()
        assert data["stripe_mode"] == "test"
        assert data["stripe_test_publishable_key"] == "pk_test_abc"
        assert data["stripe_live_publishable_key"] == "pk_live_xyz"
        assert data["test_secret_configured"] is True

        row = db_session.get(PlatformStripeSettings, 1)
        assert row is not None
        assert decrypt_secret(row.stripe_test_secret_encrypted) == "sk_test_secret123"

    def test_get_mercado_pago_settings_unauthorized(self, client):
        response = client.get("/api/admin/mercado-pago-settings")
        assert response.status_code == 401

    def test_get_mercado_pago_settings_forbidden(self, client, sample_photographer_token):
        response = client.get(
            "/api/admin/mercado-pago-settings",
            headers={"Authorization": f"Bearer {sample_photographer_token}"},
        )
        assert response.status_code == 403

    def test_get_mercado_pago_settings_success(self, client, sample_admin_token):
        response = client.get(
            "/api/admin/mercado-pago-settings",
            headers={"Authorization": f"Bearer {sample_admin_token}"},
        )
        assert response.status_code == 200
        data = response.json()
        assert data["mp_mode"] in ("production", "test")
        assert "production_access_token_configured" in data
        assert "test_access_token_configured" in data

    def test_patch_mercado_pago_settings_success(self, client, sample_admin_token, db_session):
        from app.models.platform_mercado_pago_settings import PlatformMercadoPagoSettings
        from app.core.secret_crypto import decrypt_secret

        response = client.patch(
            "/api/admin/mercado-pago-settings",
            json={
                "mp_mode": "test",
                "test_public_key": "TEST-pub-abc",
                "test_access_token": "TEST-123456",
                "production_public_key": "APP_USR-prod-pk",
            },
            headers={"Authorization": f"Bearer {sample_admin_token}"},
        )
        assert response.status_code == 200
        data = response.json()
        assert data["mp_mode"] == "test"
        assert data["test_public_key"] == "TEST-pub-abc"
        assert data["production_public_key"] == "APP_USR-prod-pk"
        assert data["test_access_token_configured"] is True

        row = db_session.get(PlatformMercadoPagoSettings, 1)
        assert row is not None
        assert decrypt_secret(row.test_access_token_encrypted) == "TEST-123456"

    def test_post_mercado_pago_pix_payment_no_token_returns_503(self, client):
        """Sem access token MP configurado na base — não chama API externa com sucesso."""
        response = client.post(
            "/api/checkout/mercadopago/pix-payment",
            json={
                "transaction_amount": "10.50",
                "payer_email": "buyer@example.com",
                "payer_full_name": "Comprador Teste",
                "payer_document": "12345678909",
                "description": "Teste",
            },
        )
        assert response.status_code == 503
        detail = str(response.json().get("detail", "")).lower()
        assert "access token" in detail or "configurado" in detail

    def test_get_checkout_payment_config_public(self, client):
        response = client.get("/api/checkout/payment-config")
        assert response.status_code == 200
        data = response.json()
        assert "pix" in data and "card" in data
        assert "enabled" in data["pix"] and "enabled" in data["card"]
        assert "stripe" in data and "mercado_pago" in data

    def test_get_payment_routing_admin_success(self, client, sample_admin_token):
        response = client.get(
            "/api/admin/payment-routing",
            headers={"Authorization": f"Bearer {sample_admin_token}"},
        )
        assert response.status_code == 200
        data = response.json()
        assert data["pix_provider"] in ("none", "stripe", "mercado_pago")
        assert data["card_provider"] in ("none", "stripe", "mercado_pago")

    def test_patch_payment_routing_admin(self, client, sample_admin_token, db_session):
        from app.models.platform_payment_routing import PlatformPaymentRouting

        response = client.patch(
            "/api/admin/payment-routing",
            json={"pix_provider": "stripe", "card_provider": "mercado_pago"},
            headers={"Authorization": f"Bearer {sample_admin_token}"},
        )
        assert response.status_code == 200
        data = response.json()
        assert data["pix_provider"] == "stripe"
        assert data["card_provider"] == "mercado_pago"
        row = db_session.get(PlatformPaymentRouting, 1)
        assert row is not None
        assert row.pix_provider == "stripe"
        assert row.card_provider == "mercado_pago"

    def test_list_albums_admin_success(self, client, sample_admin_token, sample_album):
        response = client.get(
            "/api/admin/albums",
            headers={"Authorization": f"Bearer {sample_admin_token}"},
        )
        assert response.status_code == 200
        data = response.json()
        assert data["total"] >= 1
        assert any(item["id"] == str(sample_album.id) for item in data["items"])

    def test_list_albums_admin_forbidden(self, client, sample_photographer_token):
        response = client.get(
            "/api/admin/albums",
            headers={"Authorization": f"Bearer {sample_photographer_token}"},
        )
        assert response.status_code == 403

    def test_admin_hide_album_visibility(self, client, sample_admin_token, sample_album):
        assert sample_album.parent_album_id is None
        response = client.patch(
            f"/api/admin/albums/{sample_album.id}/visibility",
            json={"visible_in_public_list": False},
            headers={"Authorization": f"Bearer {sample_admin_token}"},
        )
        assert response.status_code == 200
        assert response.json()["visible_in_public_list"] is False

    def test_admin_publish_folder_visibility(
        self, client, sample_admin_token, sample_album, db_session
    ):
        folder = Album(
            id=uuid4(),
            photographer_id=sample_album.photographer_id,
            name="Pasta admin",
            date=datetime.now(timezone.utc),
            status=AlbumStatus.DRAFT,
            parent_album_id=sample_album.id,
            allows_subalbums=False,
            price_per_photo=10.0,
        )
        db_session.add(folder)
        db_session.flush()

        response = client.patch(
            f"/api/admin/albums/{folder.id}/visibility",
            json={"visible_in_public_list": True},
            headers={"Authorization": f"Bearer {sample_admin_token}"},
        )
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "PUBLISHED"

        response = client.patch(
            f"/api/admin/albums/{folder.id}/visibility",
            json={"visible_in_public_list": False},
            headers={"Authorization": f"Bearer {sample_admin_token}"},
        )
        assert response.status_code == 200
        assert response.json()["status"] == "DRAFT"

    def test_admin_delete_album_soft(self, client, sample_admin_token, sample_album, db_session):
        from app.repositories.album_repository import AlbumRepository

        response = client.delete(
            f"/api/admin/albums/{sample_album.id}",
            headers={"Authorization": f"Bearer {sample_admin_token}"},
        )
        assert response.status_code == 204
        repo = AlbumRepository(db_session)
        gone = repo.get_by_id(sample_album.id)
        assert gone is None
        inc = repo.get_by_id_include_deleted(sample_album.id)
        assert inc is not None and inc.deleted_at is not None