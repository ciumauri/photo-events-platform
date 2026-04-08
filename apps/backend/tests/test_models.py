"""Testes para modelos SQLAlchemy"""

import pytest
from uuid import uuid4
from datetime import datetime, timedelta

from app.models.user import User, UserRole
from app.models.album import Album, AlbumStatus
from app.models.photo import Photo
from app.models.order import Order, OrderStatus, PaymentProvider, OrderItem
from app.models.wallet import Wallet, WalletAlbumBalance, WalletTransaction, TransactionType


class TestUser:
    """Testes para o modelo User"""

    def test_create_user(self, db_session):
        """Testa criação de usuário"""
        user = User(
            id=uuid4(),
            email="test@example.com",
            password_hash="hashed_password",
            role=UserRole.CLIENT,
        )
        db_session.add(user)
        db_session.flush()
        db_session.refresh(user)

        assert user.id is not None
        assert user.email == "test@example.com"
        assert user.role == UserRole.CLIENT
        assert user.created_at is not None

    def test_user_email_unique(self, db_session):
        """Testa que email deve ser único"""
        user1 = User(
            id=uuid4(),
            email="duplicate@example.com",
            password_hash="hash1",
            role=UserRole.CLIENT,
        )
        db_session.add(user1)
        db_session.flush()

        user2 = User(
            id=uuid4(),
            email="duplicate@example.com",
            password_hash="hash2",
            role=UserRole.CLIENT,
        )
        db_session.add(user2)

        with pytest.raises(Exception):  # IntegrityError
            db_session.flush()

    def test_user_default_role(self, db_session):
        """Testa que role padrão é CLIENT"""
        user = User(
            id=uuid4(),
            email="default@example.com",
            password_hash="hash",
        )
        db_session.add(user)
        db_session.flush()
        db_session.refresh(user)

        assert user.role == UserRole.CLIENT


class TestAlbum:
    """Testes para o modelo Album"""

    def test_create_album(self, db_session, sample_photographer):
        """Testa criação de álbum"""
        album = Album(
            id=uuid4(),
            photographer_id=sample_photographer.id,
            name="Test Album",
            date=datetime.now() + timedelta(days=30),
            status=AlbumStatus.PUBLISHED,
        )
        db_session.add(album)
        db_session.flush()
        db_session.refresh(album)

        assert album.id is not None
        assert album.name == "Test Album"
        assert album.photographer_id == sample_photographer.id
        assert album.status == AlbumStatus.PUBLISHED
        assert album.created_at is not None
        assert album.visible_in_public_list is False

    def test_album_default_status(self, db_session, sample_photographer):
        """Testa que status padrão é DRAFT"""
        album = Album(
            id=uuid4(),
            photographer_id=sample_photographer.id,
            name="Draft Album",
            date=datetime.now(),
        )
        db_session.add(album)
        db_session.flush()
        db_session.refresh(album)

        assert album.status == AlbumStatus.DRAFT

    def test_album_relationship_photographer(self, db_session, sample_photographer):
        """Testa relacionamento com photographer"""
        album = Album(
            id=uuid4(),
            photographer_id=sample_photographer.id,
            name="Test Album",
            date=datetime.now(),
        )
        db_session.add(album)
        db_session.flush()
        db_session.refresh(album)

        assert album.photographer.id == sample_photographer.id
        assert album.photographer.email == sample_photographer.email


class TestPhoto:
    """Testes para o modelo Photo"""

    def test_create_photo(self, db_session, sample_album):
        """Testa criação de foto"""
        photo = Photo(
            id=uuid4(),
            album_id=sample_album.id,
            original_path="s3://bucket/original.jpg",
            watermark_path="s3://bucket/watermark.jpg",
        )
        db_session.add(photo)
        db_session.flush()
        db_session.refresh(photo)

        assert photo.id is not None
        assert photo.album_id == sample_album.id
        assert photo.original_path == "s3://bucket/original.jpg"
        assert photo.watermark_path == "s3://bucket/watermark.jpg"
        assert photo.created_at is not None

    def test_photo_relationship_album(self, db_session, sample_album):
        """Testa relacionamento com album"""
        photo = Photo(
            id=uuid4(),
            album_id=sample_album.id,
            original_path="s3://bucket/original.jpg",
            watermark_path="s3://bucket/watermark.jpg",
        )
        db_session.add(photo)
        db_session.flush()
        db_session.refresh(photo)

        assert photo.album.id == sample_album.id
        assert photo.album.name == sample_album.name


class TestOrder:
    """Testes para o modelo Order"""

    def test_create_order(self, db_session, sample_user, sample_album):
        """Testa criação de pedido"""
        order = Order(
            id=uuid4(),
            user_id=sample_user.id,
            album_id=sample_album.id,
            total_amount=100.50,
            status=OrderStatus.PENDING,
        )
        db_session.add(order)
        db_session.flush()
        db_session.refresh(order)

        assert order.id is not None
        assert order.user_id == sample_user.id
        assert order.album_id == sample_album.id
        assert order.total_amount == 100.50
        assert order.status == OrderStatus.PENDING
        assert order.created_at is not None

    def test_order_default_status(self, db_session, sample_user, sample_album):
        """Testa que status padrão é PENDING"""
        order = Order(
            id=uuid4(),
            user_id=sample_user.id,
            album_id=sample_album.id,
            total_amount=50.00,
        )
        db_session.add(order)
        db_session.flush()
        db_session.refresh(order)

        assert order.status == OrderStatus.PENDING

    def test_order_with_items(self, db_session, sample_user, sample_album, sample_photo):
        """Testa pedido com itens"""
        order = Order(
            id=uuid4(),
            user_id=sample_user.id,
            album_id=sample_album.id,
            total_amount=50.00,
        )
        db_session.add(order)
        db_session.flush()

        order_item = OrderItem(
            id=uuid4(),
            order_id=order.id,
            photo_id=sample_photo.id,
            price=50.00,
        )
        db_session.add(order_item)
        db_session.flush()
        db_session.refresh(order)

        assert len(order.items) == 1
        assert order.items[0].photo_id == sample_photo.id
        assert order.items[0].price == 50.00


class TestWallet:
    """Testes para o modelo Wallet"""

    def test_create_wallet(self, db_session, sample_user):
        """Testa criação de carteira"""
        wallet = Wallet(
            id=uuid4(),
            owner_id=sample_user.id,
        )
        db_session.add(wallet)
        db_session.flush()
        db_session.refresh(wallet)

        assert wallet.id is not None
        assert wallet.owner_id == sample_user.id

    def test_wallet_unique_owner(self, db_session, sample_user):
        """Testa que owner deve ser único"""
        wallet1 = Wallet(
            id=uuid4(),
            owner_id=sample_user.id,
        )
        db_session.add(wallet1)
        db_session.flush()

        wallet2 = Wallet(
            id=uuid4(),
            owner_id=sample_user.id,
        )
        db_session.add(wallet2)

        with pytest.raises(Exception):  # IntegrityError
            db_session.flush()
