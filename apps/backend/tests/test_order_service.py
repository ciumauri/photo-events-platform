"""Testes para OrderService"""

import pytest
from unittest.mock import patch, Mock
from uuid import uuid4
from decimal import Decimal

from app.services.order_service import OrderService
from app.schemas.order import OrderCreate, GuestOrderCreate, OrderItemCreate
from app.models.order import Order, OrderStatus
from app.models.user import User, UserRole
from app.models.album import Album, AlbumStatus
from app.models.photo import Photo
from datetime import datetime, timedelta


class TestOrderService:
    """Testes para OrderService"""

    def test_create_order_success(self, db_session, sample_user, sample_album):
        """Testa criação de pedido para usuário autenticado"""
        # Criar fotos
        photo1 = Photo(
            id=uuid4(),
            album_id=sample_album.id,
            original_path="s3://bucket/photo1.jpg",
            watermark_path="s3://bucket/watermark1.jpg",
        )
        photo2 = Photo(
            id=uuid4(),
            album_id=sample_album.id,
            original_path="s3://bucket/photo2.jpg",
            watermark_path="s3://bucket/watermark2.jpg",
        )
        db_session.add_all([photo1, photo2])
        db_session.commit()

        service = OrderService(db_session)
        order_data = OrderCreate(
            album_id=sample_album.id,
            items=[
                OrderItemCreate(photo_id=photo1.id, price=Decimal("50.00")),
                OrderItemCreate(photo_id=photo2.id, price=Decimal("75.00")),
            ],
            payment_method="pix",
        )

        order = service.create_order(order_data, sample_user.id)

        assert order.id is not None
        assert order.user_id == sample_user.id
        assert order.album_id == sample_album.id
        assert order.total_amount == Decimal("125.00")
        assert order.status == OrderStatus.PAID
        assert len(order.items) == 2

    @patch('app.services.order_service.email_service')
    def test_create_guest_order_new_user(self, mock_email, db_session, sample_album):
        """Testa criação de pedido como convidado com novo usuário"""
        # Criar foto
        photo = Photo(
            id=uuid4(),
            album_id=sample_album.id,
            original_path="s3://bucket/photo.jpg",
            watermark_path="s3://bucket/watermark.jpg",
        )
        db_session.add(photo)
        db_session.commit()

        mock_email.send_post_purchase_access_email.return_value = True

        service = OrderService(db_session)
        order_data = GuestOrderCreate(
            album_id=sample_album.id,
            customer_email="newguest@example.com",
            customer_name="New Guest",
            items=[
                OrderItemCreate(photo_id=photo.id, price=Decimal("50.00")),
            ],
            payment_method="pix",
        )

        order, user, is_new_user = service.create_guest_order(order_data)

        assert order.id is not None
        assert order.customer_email == "newguest@example.com"
        assert order.total_amount == Decimal("50.00")
        assert is_new_user is True
        assert user.email == "newguest@example.com"
        assert mock_email.send_post_purchase_access_email.called
        call_kwargs = mock_email.send_post_purchase_access_email.call_args.kwargs
        assert call_kwargs["is_new_account"] is True
        assert call_kwargs["temp_password"]

    @patch('app.services.order_service.email_service')
    def test_create_guest_order_existing_user(self, mock_email, db_session, sample_user, sample_album):
        """Testa criação de pedido como convidado com usuário existente"""
        # Criar foto
        photo = Photo(
            id=uuid4(),
            album_id=sample_album.id,
            original_path="s3://bucket/photo.jpg",
            watermark_path="s3://bucket/watermark.jpg",
        )
        db_session.add(photo)
        db_session.commit()

        mock_email.send_post_purchase_access_email.return_value = True

        service = OrderService(db_session)
        order_data = GuestOrderCreate(
            album_id=sample_album.id,
            customer_email=sample_user.email,
            customer_name="Existing User",
            items=[
                OrderItemCreate(photo_id=photo.id, price=Decimal("50.00")),
            ],
            payment_method="pix",
        )

        order, user, is_new_user = service.create_guest_order(order_data)

        assert order.id is not None
        assert is_new_user is False
        assert user.id == sample_user.id
        assert mock_email.send_post_purchase_access_email.called
        call_kwargs = mock_email.send_post_purchase_access_email.call_args.kwargs
        assert call_kwargs["is_new_account"] is False
        assert call_kwargs["temp_password"] is None

    def test_create_guest_order_photo_not_found(self, db_session, sample_album):
        """Testa criação de pedido com foto inexistente"""
        service = OrderService(db_session)
        order_data = GuestOrderCreate(
            album_id=sample_album.id,
            customer_email="test@example.com",
            items=[
                OrderItemCreate(photo_id=uuid4(), price=Decimal("50.00")),
            ],
            payment_method="pix",
        )

        with pytest.raises(ValueError, match="não encontrada"):
            service.create_guest_order(order_data)

    def test_get_order_by_id_success(self, db_session, sample_user, sample_album):
        """Testa obtenção de pedido por ID"""
        # Criar pedido
        order = Order(
            id=uuid4(),
            user_id=sample_user.id,
            album_id=sample_album.id,
            total_amount=Decimal("100.00"),
            status=OrderStatus.PENDING,
        )
        db_session.add(order)
        db_session.commit()

        service = OrderService(db_session)
        found = service.get_order_by_id(order.id)

        assert found is not None
        assert found.id == order.id
        assert found.user_id == sample_user.id

    def test_get_order_by_id_not_found(self, db_session):
        """Testa obtenção de pedido inexistente"""
        service = OrderService(db_session)
        order = service.get_order_by_id(uuid4())

        assert order is None

    def test_update_order_status(self, db_session, sample_user, sample_album):
        """Testa atualização de status do pedido"""
        # Criar pedido
        order = Order(
            id=uuid4(),
            user_id=sample_user.id,
            album_id=sample_album.id,
            total_amount=Decimal("100.00"),
            status=OrderStatus.PENDING,
        )
        db_session.add(order)
        db_session.commit()

        service = OrderService(db_session)
        updated = service.update_order_status(order.id, OrderStatus.PAID)

        assert updated is not None
        assert updated.status == OrderStatus.PAID

    def test_update_order_status_not_found(self, db_session):
        """Testa atualização de status de pedido inexistente"""
        service = OrderService(db_session)
        result = service.update_order_status(uuid4(), OrderStatus.PAID)

        assert result is None

    # ========== Testes de Desconto Progressivo ==========

    def test_create_order_with_progressive_discount_5_percent(self, db_session, sample_user, sample_album):
        """Desconto progressivo: 2 fotos = 5%"""
        sample_album.allow_progressive_discount = True
        db_session.commit()

        photo1 = Photo(
            id=uuid4(),
            album_id=sample_album.id,
            original_path="s3://bucket/p1.jpg",
            watermark_path="s3://bucket/w1.jpg",
        )
        photo2 = Photo(
            id=uuid4(),
            album_id=sample_album.id,
            original_path="s3://bucket/p2.jpg",
            watermark_path="s3://bucket/w2.jpg",
        )
        db_session.add_all([photo1, photo2])
        db_session.commit()

        service = OrderService(db_session)
        order_data = OrderCreate(
            album_id=sample_album.id,
            items=[
                OrderItemCreate(photo_id=photo1.id, price=Decimal("50.00")),
                OrderItemCreate(photo_id=photo2.id, price=Decimal("50.00")),
            ],
            payment_method="pix",
        )
        order = service.create_order(order_data, sample_user.id)
        # Subtotal 100, 5% = 95
        assert order.total_amount == Decimal("95.00")

    def test_create_order_with_progressive_discount_10_percent(self, db_session, sample_user, sample_album):
        """Desconto progressivo: 5 fotos = 10%"""
        sample_album.allow_progressive_discount = True
        db_session.commit()

        photos = [
            Photo(
                id=uuid4(),
                album_id=sample_album.id,
                original_path=f"s3://bucket/p{i}.jpg",
                watermark_path=f"s3://bucket/w{i}.jpg",
            )
            for i in range(5)
        ]
        db_session.add_all(photos)
        db_session.commit()

        service = OrderService(db_session)
        order_data = OrderCreate(
            album_id=sample_album.id,
            items=[
                OrderItemCreate(photo_id=p.id, price=Decimal("100.00")) for p in photos
            ],
            payment_method="card",
        )
        order = service.create_order(order_data, sample_user.id)
        # Subtotal 500, 10% = 450
        assert order.total_amount == Decimal("450.00")

    def test_create_order_with_progressive_discount_20_percent(self, db_session, sample_user, sample_album):
        """Desconto progressivo: 10 fotos = 20%"""
        sample_album.allow_progressive_discount = True
        db_session.commit()

        photos = [
            Photo(
                id=uuid4(),
                album_id=sample_album.id,
                original_path=f"s3://bucket/p{i}.jpg",
                watermark_path=f"s3://bucket/w{i}.jpg",
            )
            for i in range(10)
        ]
        db_session.add_all(photos)
        db_session.commit()

        service = OrderService(db_session)
        order_data = OrderCreate(
            album_id=sample_album.id,
            items=[
                OrderItemCreate(photo_id=p.id, price=Decimal("100.00")) for p in photos
            ],
            payment_method="pix",
        )
        order = service.create_order(order_data, sample_user.id)
        # Subtotal 1000, 20% = 800
        assert order.total_amount == Decimal("800.00")

    def test_create_order_without_progressive_discount(self, db_session, sample_user, sample_album):
        """Sem desconto quando evento não permite (2 fotos, total integral)"""
        sample_album.allow_progressive_discount = False
        db_session.commit()

        photo1 = Photo(
            id=uuid4(),
            album_id=sample_album.id,
            original_path="s3://bucket/p1.jpg",
            watermark_path="s3://bucket/w1.jpg",
        )
        photo2 = Photo(
            id=uuid4(),
            album_id=sample_album.id,
            original_path="s3://bucket/p2.jpg",
            watermark_path="s3://bucket/w2.jpg",
        )
        db_session.add_all([photo1, photo2])
        db_session.commit()

        service = OrderService(db_session)
        order_data = OrderCreate(
            album_id=sample_album.id,
            items=[
                OrderItemCreate(photo_id=photo1.id, price=Decimal("50.00")),
                OrderItemCreate(photo_id=photo2.id, price=Decimal("50.00")),
            ],
            payment_method="card",
        )
        order = service.create_order(order_data, sample_user.id)
        assert order.total_amount == Decimal("100.00")

    def test_create_order_single_item_no_discount(self, db_session, sample_user, sample_album):
        """1 foto: sem desconto mesmo com allow_progressive_discount"""
        sample_album.allow_progressive_discount = True
        db_session.commit()

        photo = Photo(
            id=uuid4(),
            album_id=sample_album.id,
            original_path="s3://bucket/p.jpg",
            watermark_path="s3://bucket/w.jpg",
        )
        db_session.add(photo)
        db_session.commit()

        service = OrderService(db_session)
        order_data = OrderCreate(
            album_id=sample_album.id,
            items=[OrderItemCreate(photo_id=photo.id, price=Decimal("50.00"))],
            payment_method="pix",
        )
        order = service.create_order(order_data, sample_user.id)
        assert order.total_amount == Decimal("50.00")

    @patch('app.services.order_service.email_service')
    def test_create_guest_order_with_progressive_discount(self, mock_email, db_session, sample_album):
        """Guest order com desconto progressivo (2 fotos, 5%)"""
        sample_album.allow_progressive_discount = True
        db_session.commit()

        photo1 = Photo(
            id=uuid4(),
            album_id=sample_album.id,
            original_path="s3://bucket/p1.jpg",
            watermark_path="s3://bucket/w1.jpg",
        )
        photo2 = Photo(
            id=uuid4(),
            album_id=sample_album.id,
            original_path="s3://bucket/p2.jpg",
            watermark_path="s3://bucket/w2.jpg",
        )
        db_session.add_all([photo1, photo2])
        db_session.commit()

        mock_email.send_post_purchase_access_email.return_value = True

        service = OrderService(db_session)
        order_data = GuestOrderCreate(
            album_id=sample_album.id,
            customer_email="guest@example.com",
            items=[
                OrderItemCreate(photo_id=photo1.id, price=Decimal("20.00")),
                OrderItemCreate(photo_id=photo2.id, price=Decimal("20.00")),
            ],
            payment_method="pix",
        )
        order, _, _ = service.create_guest_order(order_data)
        # Subtotal 40, 5% = 38
        assert order.total_amount == Decimal("38.00")
