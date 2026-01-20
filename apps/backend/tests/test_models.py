"""Testes para modelos SQLAlchemy"""

import pytest
from uuid import uuid4
from datetime import datetime, timedelta

from app.models.user import User, UserRole
from app.models.event import Event, EventStatus
from app.models.photo import Photo
from app.models.order import Order, OrderStatus, PaymentProvider, OrderItem
from app.models.wallet import Wallet, WalletEventBalance, WalletTransaction, TransactionType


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
        db_session.commit()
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
        db_session.commit()

        user2 = User(
            id=uuid4(),
            email="duplicate@example.com",
            password_hash="hash2",
            role=UserRole.CLIENT,
        )
        db_session.add(user2)

        with pytest.raises(Exception):  # IntegrityError
            db_session.commit()

    def test_user_default_role(self, db_session):
        """Testa que role padrão é CLIENT"""
        user = User(
            id=uuid4(),
            email="default@example.com",
            password_hash="hash",
        )
        db_session.add(user)
        db_session.commit()
        db_session.refresh(user)

        assert user.role == UserRole.CLIENT


class TestEvent:
    """Testes para o modelo Event"""

    def test_create_event(self, db_session, sample_photographer):
        """Testa criação de evento"""
        event = Event(
            id=uuid4(),
            photographer_id=sample_photographer.id,
            name="Test Event",
            date=datetime.now() + timedelta(days=30),
            status=EventStatus.PUBLISHED,
        )
        db_session.add(event)
        db_session.commit()
        db_session.refresh(event)

        assert event.id is not None
        assert event.name == "Test Event"
        assert event.photographer_id == sample_photographer.id
        assert event.status == EventStatus.PUBLISHED
        assert event.created_at is not None

    def test_event_default_status(self, db_session, sample_photographer):
        """Testa que status padrão é DRAFT"""
        event = Event(
            id=uuid4(),
            photographer_id=sample_photographer.id,
            name="Draft Event",
            date=datetime.now(),
        )
        db_session.add(event)
        db_session.commit()
        db_session.refresh(event)

        assert event.status == EventStatus.DRAFT

    def test_event_relationship_photographer(self, db_session, sample_photographer):
        """Testa relacionamento com photographer"""
        event = Event(
            id=uuid4(),
            photographer_id=sample_photographer.id,
            name="Test Event",
            date=datetime.now(),
        )
        db_session.add(event)
        db_session.commit()
        db_session.refresh(event)

        assert event.photographer.id == sample_photographer.id
        assert event.photographer.email == sample_photographer.email


class TestPhoto:
    """Testes para o modelo Photo"""

    def test_create_photo(self, db_session, sample_event):
        """Testa criação de foto"""
        photo = Photo(
            id=uuid4(),
            event_id=sample_event.id,
            original_path="s3://bucket/original.jpg",
            watermark_path="s3://bucket/watermark.jpg",
        )
        db_session.add(photo)
        db_session.commit()
        db_session.refresh(photo)

        assert photo.id is not None
        assert photo.event_id == sample_event.id
        assert photo.original_path == "s3://bucket/original.jpg"
        assert photo.watermark_path == "s3://bucket/watermark.jpg"
        assert photo.created_at is not None

    def test_photo_relationship_event(self, db_session, sample_event):
        """Testa relacionamento com event"""
        photo = Photo(
            id=uuid4(),
            event_id=sample_event.id,
            original_path="s3://bucket/original.jpg",
            watermark_path="s3://bucket/watermark.jpg",
        )
        db_session.add(photo)
        db_session.commit()
        db_session.refresh(photo)

        assert photo.event.id == sample_event.id
        assert photo.event.name == sample_event.name


class TestOrder:
    """Testes para o modelo Order"""

    def test_create_order(self, db_session, sample_user, sample_event):
        """Testa criação de pedido"""
        order = Order(
            id=uuid4(),
            user_id=sample_user.id,
            event_id=sample_event.id,
            total_amount=100.50,
            status=OrderStatus.PENDING,
        )
        db_session.add(order)
        db_session.commit()
        db_session.refresh(order)

        assert order.id is not None
        assert order.user_id == sample_user.id
        assert order.event_id == sample_event.id
        assert order.total_amount == 100.50
        assert order.status == OrderStatus.PENDING
        assert order.created_at is not None

    def test_order_default_status(self, db_session, sample_user, sample_event):
        """Testa que status padrão é PENDING"""
        order = Order(
            id=uuid4(),
            user_id=sample_user.id,
            event_id=sample_event.id,
            total_amount=50.00,
        )
        db_session.add(order)
        db_session.commit()
        db_session.refresh(order)

        assert order.status == OrderStatus.PENDING

    def test_order_with_items(self, db_session, sample_user, sample_event, sample_photo):
        """Testa pedido com itens"""
        order = Order(
            id=uuid4(),
            user_id=sample_user.id,
            event_id=sample_event.id,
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
        db_session.commit()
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
        db_session.commit()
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
        db_session.commit()

        wallet2 = Wallet(
            id=uuid4(),
            owner_id=sample_user.id,
        )
        db_session.add(wallet2)

        with pytest.raises(Exception):  # IntegrityError
            db_session.commit()
