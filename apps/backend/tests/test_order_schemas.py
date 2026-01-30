"""Testes para schemas de Order"""

import pytest
from datetime import datetime
from uuid import uuid4
from decimal import Decimal

from app.schemas.order import (
    OrderItemCreate,
    OrderCreate,
    GuestOrderCreate,
    OrderItemResponse,
    OrderResponse,
)
from app.models.order import OrderStatus, PaymentProvider


class TestOrderSchemas:
    """Testes para schemas de Order"""

    def test_order_item_create(self):
        """Testa OrderItemCreate"""
        photo_id = uuid4()
        data = {
            "photo_id": photo_id,
            "price": "50.00",
        }
        item = OrderItemCreate(**data)
        
        assert item.photo_id == photo_id
        assert item.price == Decimal("50.00")

    def test_order_create(self):
        """Testa OrderCreate"""
        album_id = uuid4()
        photo_id = uuid4()
        data = {
            "album_id": album_id,
            "items": [
                {
                    "photo_id": photo_id,
                    "price": "50.00"
                }
            ],
            "payment_provider": "PAGAR_ME",
        }
        order = OrderCreate(**data)
        
        assert order.album_id == album_id
        assert len(order.items) == 1
        assert order.items[0].photo_id == photo_id
        assert order.payment_provider == PaymentProvider.PAGAR_ME

    def test_order_create_optional_payment_provider(self):
        """Testa OrderCreate sem payment_provider"""
        album_id = uuid4()
        photo_id = uuid4()
        data = {
            "album_id": album_id,
            "items": [
                {
                    "photo_id": photo_id,
                    "price": "50.00"
                }
            ],
        }
        order = OrderCreate(**data)
        
        assert order.payment_provider is None

    def test_guest_order_create(self):
        """Testa GuestOrderCreate"""
        album_id = uuid4()
        photo_id = uuid4()
        data = {
            "album_id": album_id,
            "customer_email": "guest@example.com",
            "customer_name": "Guest User",
            "items": [
                {
                    "photo_id": photo_id,
                    "price": "50.00"
                }
            ],
            "payment_provider": "PAGAR_ME",
        }
        order = GuestOrderCreate(**data)
        
        assert order.album_id == album_id
        assert order.customer_email == "guest@example.com"
        assert order.customer_name == "Guest User"
        assert len(order.items) == 1

    def test_guest_order_create_optional_name(self):
        """Testa GuestOrderCreate sem customer_name"""
        album_id = uuid4()
        photo_id = uuid4()
        data = {
            "album_id": album_id,
            "customer_email": "guest@example.com",
            "items": [
                {
                    "photo_id": photo_id,
                    "price": "50.00"
                }
            ],
        }
        order = GuestOrderCreate(**data)
        
        assert order.customer_name is None

    def test_order_item_response(self):
        """Testa OrderItemResponse"""
        item_id = uuid4()
        photo_id = uuid4()
        data = {
            "id": item_id,
            "photo_id": photo_id,
            "price": "50.00",
        }
        item = OrderItemResponse(**data)
        
        assert item.id == item_id
        assert item.photo_id == photo_id
        assert item.price == Decimal("50.00")

    def test_order_response(self):
        """Testa OrderResponse"""
        order_id = uuid4()
        user_id = uuid4()
        album_id = uuid4()
        item_id = uuid4()
        photo_id = uuid4()
        data = {
            "id": order_id,
            "user_id": user_id,
            "customer_email": "customer@example.com",
            "album_id": album_id,
            "total_amount": "100.00",
            "status": OrderStatus.PENDING,
            "payment_provider": PaymentProvider.PAGAR_ME,
            "created_at": datetime.now(),
            "items": [
                {
                    "id": item_id,
                    "photo_id": photo_id,
                    "price": "50.00"
                }
            ],
        }
        order = OrderResponse(**data)
        
        assert order.id == order_id
        assert order.user_id == user_id
        assert order.customer_email == "customer@example.com"
        assert order.album_id == album_id
        assert order.total_amount == Decimal("100.00")
        assert order.status == OrderStatus.PENDING
        assert len(order.items) == 1

    def test_order_response_optional_fields(self):
        """Testa OrderResponse com campos opcionais"""
        order_id = uuid4()
        album_id = uuid4()
        data = {
            "id": order_id,
            "album_id": album_id,
            "total_amount": "100.00",
            "status": OrderStatus.PENDING,
            "created_at": datetime.now(),
            "items": [],
        }
        order = OrderResponse(**data)
        
        assert order.user_id is None
        assert order.customer_email is None
        assert order.payment_provider is None
        assert len(order.items) == 0
