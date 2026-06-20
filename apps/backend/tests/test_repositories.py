"""Testes para repositórios"""

import pytest
from uuid import uuid4, UUID
from datetime import datetime, timedelta

from app.repositories.user_repository import UserRepository
from app.repositories.album_repository import AlbumRepository
from app.models.user import User, UserRole
from app.models.album import Album, AlbumStatus


class TestUserRepository:
    """Testes para UserRepository"""

    def test_get_by_id(self, db_session, sample_user):
        """Testa obtenção de usuário por ID"""
        repo = UserRepository(db_session)
        user = repo.get_by_id(sample_user.id)

        assert user is not None
        assert user.id == sample_user.id
        assert user.email == sample_user.email

    def test_get_by_id_not_found(self, db_session):
        """Testa obtenção de usuário inexistente"""
        repo = UserRepository(db_session)
        user = repo.get_by_id(uuid4())

        assert user is None

    def test_get_by_email(self, db_session, sample_user):
        """Testa obtenção de usuário por email"""
        repo = UserRepository(db_session)
        user = repo.get_by_email(sample_user.email)

        assert user is not None
        assert user.email == sample_user.email

    def test_get_by_email_not_found(self, db_session):
        """Testa obtenção de usuário por email inexistente"""
        repo = UserRepository(db_session)
        user = repo.get_by_email("nonexistent@example.com")

        assert user is None

    def test_get_by_slug(self, db_session, sample_photographer):
        """Testa obtenção de usuário por slug (nick para página registraae.com/nick)"""
        repo = UserRepository(db_session)
        user = repo.get_by_slug("photographer")

        assert user is not None
        assert user.slug == sample_photographer.slug
        assert user.email == sample_photographer.email

    def test_get_by_slug_not_found(self, db_session):
        """Testa obtenção de usuário por slug inexistente"""
        repo = UserRepository(db_session)
        user = repo.get_by_slug("nickinexistente")

        assert user is None

    def test_create_user(self, db_session):
        """Testa criação de usuário via repositório"""
        repo = UserRepository(db_session)
        new_user = User(
            id=uuid4(),
            email="newuser@example.com",
            password_hash="hash",
            role=UserRole.CLIENT,
        )
        created = repo.create(new_user)

        assert created.id is not None
        assert created.email == "newuser@example.com"

        # Verificar que foi salvo no banco
        found = repo.get_by_id(created.id)
        assert found is not None
        assert found.email == created.email


class TestAlbumRepository:
    """Testes para AlbumRepository"""

    def test_get_by_id(self, db_session, sample_album):
        """Testa obtenção de álbum por ID"""
        repo = AlbumRepository(db_session)
        album = repo.get_by_id(sample_album.id)

        assert album is not None
        assert album.id == sample_album.id
        assert album.name == sample_album.name

    def test_get_by_id_not_found(self, db_session):
        """Testa obtenção de álbum inexistente"""
        repo = AlbumRepository(db_session)
        album = repo.get_by_id(uuid4())

        assert album is None

    def test_get_all(self, db_session, sample_photographer):
        """Testa listagem de todos os albumos"""
        repo = AlbumRepository(db_session)

        # Criar múltiplos albumos
        album1 = Album(
            id=uuid4(),
            photographer_id=sample_photographer.id,
            name="Album 1",
            date=datetime.now(),
            status=AlbumStatus.PUBLISHED,
            visible_in_public_list=True,
        )
        album2 = Album(
            id=uuid4(),
            photographer_id=sample_photographer.id,
            name="Album 2",
            date=datetime.now(),
            status=AlbumStatus.PUBLISHED,
            visible_in_public_list=True,
        )
        db_session.add_all([album1, album2])
        db_session.commit()

        albums = repo.get_all()

        assert len(albums) >= 2
        album_names = [e.name for e in albums]
        assert "Album 1" in album_names
        assert "Album 2" in album_names

    def test_get_all_with_pagination(self, db_session, sample_photographer):
        """Testa listagem com paginação"""
        repo = AlbumRepository(db_session)

        # Criar 5 albumos
        albums = []
        for i in range(5):
            album = Album(
                id=uuid4(),
                photographer_id=sample_photographer.id,
                name=f"Album {i}",
                date=datetime.now(),
                status=AlbumStatus.PUBLISHED,
                visible_in_public_list=True,
            )
            albums.append(album)
        db_session.add_all(albums)
        db_session.commit()

        # Testar paginação
        first_page = repo.get_all(skip=0, limit=2)
        assert len(first_page) == 2

        second_page = repo.get_all(skip=2, limit=2)
        assert len(second_page) == 2

    def test_get_by_photographer(self, db_session, sample_photographer):
        """Testa listagem de albumos por fotógrafo"""
        repo = AlbumRepository(db_session)

        # Criar albumo para o fotógrafo
        album = Album(
            id=uuid4(),
            photographer_id=sample_photographer.id,
            name="Photographer Album",
            date=datetime.now(),
            status=AlbumStatus.PUBLISHED,
        )
        db_session.add(album)
        db_session.commit()

        albums = repo.get_by_photographer(sample_photographer.id)

        assert len(albums) >= 1
        assert any(e.name == "Photographer Album" for e in albums)

    def test_get_published_by_photographer(self, db_session, sample_photographer):
        """Testa listagem apenas de albumos publicados do fotógrafo"""
        repo = AlbumRepository(db_session)

        album_pub = Album(
            id=uuid4(),
            photographer_id=sample_photographer.id,
            name="Published Album",
            date=datetime.now(),
            status=AlbumStatus.PUBLISHED,
            visible_in_public_list=True,
        )
        album_draft = Album(
            id=uuid4(),
            photographer_id=sample_photographer.id,
            name="Draft Album",
            date=datetime.now(),
            status=AlbumStatus.DRAFT,
        )
        db_session.add_all([album_pub, album_draft])
        db_session.commit()

        albums = repo.get_published_by_photographer(sample_photographer.id)

        assert len(albums) >= 1
        assert any(e.name == "Published Album" for e in albums)
        assert not any(e.name == "Draft Album" for e in albums)

    def test_create_album(self, db_session, sample_photographer):
        """Testa criação de albumo via repositório"""
        repo = AlbumRepository(db_session)
        new_album = Album(
            id=uuid4(),
            photographer_id=sample_photographer.id,
            name="New Album",
            date=datetime.now() + timedelta(days=30),
            status=AlbumStatus.PUBLISHED,
        )
        created = repo.create(new_album)

        assert created.id is not None
        assert created.name == "New Album"

        # Verificar que foi salvo no banco
        found = repo.get_by_id(created.id)
        assert found is not None
        assert found.name == created.name

    def test_soft_delete_branch_deletes_all_descendants(self, db_session, sample_photographer):
        """Soft delete recursivo remove álbum raiz e todas as pastas filhas."""
        repo = AlbumRepository(db_session)
        root = Album(
            id=uuid4(),
            photographer_id=sample_photographer.id,
            name="Root",
            date=datetime.now(),
            status=AlbumStatus.PUBLISHED,
            allows_subalbums=True,
        )
        folder = Album(
            id=uuid4(),
            photographer_id=sample_photographer.id,
            name="Folder",
            date=datetime.now(),
            status=AlbumStatus.PUBLISHED,
            parent_album_id=root.id,
        )
        db_session.add_all([root, folder])
        db_session.commit()

        repo.soft_delete_branch(root)

        assert repo.get_by_id(root.id) is None
        assert repo.get_by_id(folder.id) is None
        assert repo.get_by_id_include_deleted(root.id) is not None
        assert repo.get_by_id_include_deleted(folder.id) is not None
