"""Testes para OrderService"""

import pytest
from unittest.mock import patch, Mock
from uuid import uuid4
from decimal import Decimal

from app.services.order_service import OrderService
from app.schemas.order import OrderCreate, GuestOrderCreate, OrderItemCreate
from app.models.order import Order, OrderStatus, PaymentProvider
from app.models.user import User, UserRole
from app.models.event import Event, EventStatus
from app.models.photo import Photo
from datetime import datetime, timedelta


class TestOrderService:
    """Testes para OrderService"""

    def test_create_order_success(self, db_session, sample_user, sample_event):
        """Testa criação de pedido para usuário autenticado"""
        # Criar fotos
        photo1 = Photo(
            id=uuid4(),
            event_id=sample_event.id,
            original_path="s3://bucket/photo1.jpg",
            watermark_path="s3://bucket/watermark1.jpg",
        )
        photo2 = Photo(
            id=uuid4(),
            event_id=sample_event.id,
            original_path="s3://bucket/photo2.jpg",
            watermark_path="s3://bucket/watermark2.jpg",
        )
        db_session.add_all([photo1, photo2])
        db_session.commit()

        service = OrderService(db_session)
        order_data = OrderCreate(
            event_id=sample_event.id,
            items=[
                OrderItemCreate(photo_id=photo1.id, price=Decimal("50.00")),
                OrderItemCreate(photo_id=photo2.id, price=Decimal("75.00")),
            ],
            payment_provider=PaymentProvider.PAGAR_ME,
        )

        order = service.create_order(order_data, sample_user.id)

        assert order.id is not None
        assert order.user_id == sample_user.id
        assert order.event_id == sample_event.id
        assert order.total_amount == Decimal("125.00")
        assert order.status == OrderStatus.PENDING
        assert len(order.items) == 2

    @patch('app.services.order_service.email_service')
    def test_create_guest_order_new_user(self, mock_email, db_session, sample_event):
        """Testa criação de pedido como convidado com novo usuário"""
        # Criar foto
        photo = Photo(
            id=uuid4(),
            event_id=sample_event.id,
            original_path="s3://bucket/photo.jpg",
            watermark_path="s3://bucket/watermark.jpg",
        )
        db_session.add(photo)
        db_session.commit()

        mock_email.send_welcome_email.return_value = True
        mock_email.send_purchase_confirmation.return_value = True

        service = OrderService(db_session)
        order_data = GuestOrderCreate(
            event_id=sample_event.id,
            customer_email="newguest@example.com",
            customer_name="New Guest",
            items=[
                OrderItemCreate(photo_id=photo.id, price=Decimal("50.00")),
            ],
            payment_provider=PaymentProvider.PAGAR_ME,
        )

        order, user, is_new_user = service.create_guest_order(order_data)

        assert order.id is not None
        assert order.customer_email == "newguest@example.com"
        assert order.total_amount == Decimal("50.00")
        assert is_new_user is True
        assert user.email == "newguest@example.com"
        # Verificar que email foi enviado
        assert mock_email.send_welcome_email.called
        assert mock_email.send_purchase_confirmation.called

    @patch('app.services.order_service.email_service')
    def test_create_guest_order_existing_user(self, mock_email, db_session, sample_user, sample_event):
        """Testa criação de pedido como convidado com usuário existente"""
        # Criar foto
        photo = Photo(
            id=uuid4(),
            event_id=sample_event.id,
            original_path="s3://bucket/photo.jpg",
            watermark_path="s3://bucket/watermark.jpg",
        )
        db_session.add(photo)
        db_session.commit()

        mock_email.send_purchase_confirmation.return_value = True

        service = OrderService(db_session)
        order_data = GuestOrderCreate(
            event_id=sample_event.id,
            customer_email=sample_user.email,
            customer_name="Existing User",
            items=[
                OrderItemCreate(photo_id=photo.id, price=Decimal("50.00")),
            ],
            payment_provider=PaymentProvider.PAGAR_ME,
        )

        order, user, is_new_user = service.create_guest_order(order_data)

        assert order.id is not None
        assert is_new_user is False
        assert user.id == sample_user.id
        # Não deve enviar email de boas-vindas para usuário existente
        assert not mock_email.send_welcome_email.called
        assert mock_email.send_purchase_confirmation.called

    def test_create_guest_order_photo_not_found(self, db_session, sample_event):
        """Testa criação de pedido com foto inexistente"""
        service = OrderService(db_session)
        order_data = GuestOrderCreate(
            event_id=sample_event.id,
            customer_email="test@example.com",
            items=[
                OrderItemCreate(photo_id=uuid4(), price=Decimal("50.00")),
            ],
        )

        with pytest.raises(ValueError, match="não encontrada"):
            service.create_guest_order(order_data)

    def test_get_order_by_id_success(self, db_session, sample_user, sample_event):
        """Testa obtenção de pedido por ID"""
        # Criar pedido
        order = Order(
            id=uuid4(),
            user_id=sample_user.id,
            event_id=sample_event.id,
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

    def test_update_order_status(self, db_session, sample_user, sample_event):
        """Testa atualização de status do pedido"""
        # Criar pedido
        order = Order(
            id=uuid4(),
            user_id=sample_user.id,
            event_id=sample_event.id,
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
