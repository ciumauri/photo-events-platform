"""Testes para serviços"""

import pytest
from decimal import Decimal
from uuid import uuid4
from datetime import datetime, timedelta

from app.services.album_service import AlbumService
from app.schemas.album import AlbumCreate
from app.models.album import Album, AlbumCategory, AlbumStatus


class TestAlbumService:
    """Testes para AlbumService"""

    def test_get_album(self, db_session, sample_album):
        """Testa obtenção de álbum"""
        service = AlbumService(db_session)
        album = service.get_album(sample_album.id)

        assert album is not None
        assert album.id == sample_album.id
        assert album.name == sample_album.name

    def test_get_album_not_found(self, db_session):
        """Testa obtenção de álbum inexistente"""
        service = AlbumService(db_session)
        album = service.get_album(uuid4())

        assert album is None

    def test_list_albums(self, db_session, sample_photographer):
        """Testa listagem de álbuns"""
        service = AlbumService(db_session)

        # Criar álbuns
        album1 = Album(
            id=uuid4(),
            photographer_id=sample_photographer.id,
            name="Album 1",
            date=datetime.now(),
            status=AlbumStatus.PUBLISHED,
            visible_in_public_list=True,
            price_per_photo=Decimal("10.00"),
        )
        album2 = Album(
            id=uuid4(),
            photographer_id=sample_photographer.id,
            name="Album 2",
            date=datetime.now(),
            status=AlbumStatus.PUBLISHED,
            visible_in_public_list=True,
            price_per_photo=Decimal("10.00"),
        )
        db_session.add_all([album1, album2])
        db_session.commit()

        albums = service.list_albums()

        assert len(albums) >= 2
        album_names = [a.name for a in albums]
        assert "Album 1" in album_names
        assert "Album 2" in album_names

    def test_list_albums_with_pagination(self, db_session, sample_photographer):
        """Testa listagem com paginação"""
        service = AlbumService(db_session)

        # Criar 5 álbuns
        for i in range(5):
            album = Album(
                id=uuid4(),
                photographer_id=sample_photographer.id,
                name=f"Album {i}",
                date=datetime.now(),
                status=AlbumStatus.PUBLISHED,
                visible_in_public_list=True,
                price_per_photo=Decimal("10.00"),
            )
            db_session.add(album)
        db_session.commit()

        # Testar paginação
        first_page = service.list_albums(skip=0, limit=2)
        assert len(first_page) == 2

        second_page = service.list_albums(skip=2, limit=2)
        assert len(second_page) == 2

    def test_create_album(self, db_session, sample_photographer):
        """Testa criação de álbum"""
        service = AlbumService(db_session)

        album_data = AlbumCreate(
            name="New Service Album",
            date=datetime.now() + timedelta(days=30),
            status=AlbumStatus.PUBLISHED,
            category=AlbumCategory.FESTA,
            price_per_photo=Decimal("10.00"),
        )

        created = service.create_album(album_data, sample_photographer.id)

        assert created.id is not None
        assert created.name == "New Service Album"
        assert created.photographer_id == sample_photographer.id
        assert created.status == AlbumStatus.PUBLISHED
        assert created.visible_in_public_list is False

        # Verificar que foi salvo
        found = service.get_album(created.id)
        assert found is not None
        assert found.name == created.name

    def test_create_album_free_download_zero_price(self, db_session, sample_photographer):
        service = AlbumService(db_session)
        created = service.create_album(
            AlbumCreate(
                name="Grátis",
                date=datetime.now() + timedelta(days=1),
                status=AlbumStatus.PUBLISHED,
                category=AlbumCategory.FESTA,
                allow_free_download=True,
            ),
            sample_photographer.id,
        )
        assert created.allow_free_download is True
        assert created.price_per_photo == Decimal("0")

    def test_create_album_rejects_price_below_one_when_not_free(self, db_session, sample_photographer):
        service = AlbumService(db_session)
        with pytest.raises(ValueError, match="mínimo"):
            service.create_album(
                AlbumCreate(
                    name="Barato",
                    date=datetime.now() + timedelta(days=1),
                    status=AlbumStatus.PUBLISHED,
                    category=AlbumCategory.FESTA,
                    price_per_photo=Decimal("0.50"),
                ),
                sample_photographer.id,
            )

    def test_update_album_success(self, db_session, sample_photographer):
        """Testa atualização de álbum com sucesso"""
        service = AlbumService(db_session)
        
        # Criar álbum
        album = Album(
            id=uuid4(),
            photographer_id=sample_photographer.id,
            name="Original Album",
            date=datetime.now(),
            status=AlbumStatus.PUBLISHED,
            location="Original Location",
            price_per_photo=Decimal("10.00"),
            allow_free_download=False,
        )
        db_session.add(album)
        db_session.commit()
        
        # Atualizar álbum
        from app.schemas.album import AlbumUpdate
        update_data = AlbumUpdate(
            name="Updated Album",
            location="Updated Location",
        )
        
        updated = service.update_album(album.id, update_data, sample_photographer.id)
        
        assert updated.name == "Updated Album"
        assert updated.location == "Updated Location"
        assert updated.id == album.id
        
        # Verificar que foi salvo
        found = service.get_album(album.id)
        assert found.name == "Updated Album"
        assert found.location == "Updated Location"

    def test_update_album_not_found(self, db_session, sample_photographer):
        """Testa atualização de álbum inexistente"""
        service = AlbumService(db_session)
        
        from app.schemas.album import AlbumUpdate
        update_data = AlbumUpdate(name="Updated Album")
        
        with pytest.raises(ValueError, match="Álbum não encontrado"):
            service.update_album(uuid4(), update_data, sample_photographer.id)

    def test_update_album_not_owner(self, db_session, sample_photographer):
        """Testa atualização de álbum por fotógrafo que não é dono"""
        service = AlbumService(db_session)
        
        # Criar outro fotógrafo
        from app.models.user import User, UserRole
        other_photographer = User(
            id=uuid4(),
            email="other@example.com",
            password_hash="hashed",
            role=UserRole.PHOTOGRAPHER,
        )
        db_session.add(other_photographer)
        db_session.commit()
        
        # Criar álbum com sample_photographer
        album = Album(
            id=uuid4(),
            photographer_id=sample_photographer.id,
            name="Original Album",
            date=datetime.now(),
            status=AlbumStatus.PUBLISHED,
            price_per_photo=Decimal("10.00"),
            allow_free_download=False,
        )
        db_session.add(album)
        db_session.commit()
        
        # Tentar atualizar com outro fotógrafo
        from app.schemas.album import AlbumUpdate
        update_data = AlbumUpdate(name="Updated Album")
        
        with pytest.raises(ValueError, match="Álbum não pertence ao fotógrafo"):
            service.update_album(album.id, update_data, other_photographer.id)

    def test_update_album_partial_update(self, db_session, sample_photographer):
        """Testa atualização parcial de álbum (apenas alguns campos)"""
        service = AlbumService(db_session)
        
        # Criar álbum
        album = Album(
            id=uuid4(),
            photographer_id=sample_photographer.id,
            name="Original Album",
            date=datetime.now(),
            status=AlbumStatus.PUBLISHED,
            location="Original Location",
            cover_image="original.jpg",
            price_per_photo=Decimal("10.00"),
            allow_free_download=False,
        )
        db_session.add(album)
        db_session.commit()
        
        # Atualizar apenas o nome
        from app.schemas.album import AlbumUpdate
        update_data = AlbumUpdate(name="Updated Name")
        
        updated = service.update_album(album.id, update_data, sample_photographer.id)
        
        assert updated.name == "Updated Name"
        assert updated.location == "Original Location"  # Não alterado
        assert updated.cover_image == "original.jpg"  # Não alterado
