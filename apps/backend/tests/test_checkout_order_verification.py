"""Garante que a verificação de gateway exige comprovativos (sem isso, pedido falso pago)."""

from decimal import Decimal
from uuid import uuid4

import pytest
from unittest.mock import patch, Mock

from app.models.order import Order, OrderStatus, PaymentProvider
from app.schemas.order import GuestOrderCreate, OrderItemCreate
from app.services.checkout_order_verification import ensure_gateway_before_order_creates_paid


def test_ensure_rejects_mercado_pago_without_payment_id(db_session):
    body = GuestOrderCreate(
        album_id=uuid4(),
        customer_email="a@a.com",
        items=[OrderItemCreate(photo_id=uuid4(), price=Decimal("1.00"))],
        payment_method="pix",
        mercado_pago_payment_id=None,
    )
    with pytest.raises(ValueError, match="Falta o comprovativo"):
        ensure_gateway_before_order_creates_paid(
            db_session,
            order_data=body,
            total=Decimal("1.00"),
            pay_provider=PaymentProvider.MERCADO_PAGO,
        )


def test_ensure_rejects_reused_mercado_pago_id(db_session, sample_user, sample_album, sample_photo):
    o = Order(
        user_id=sample_user.id,
        album_id=sample_album.id,
        total_amount=Decimal("10.00"),
        status=OrderStatus.PAID,
        payment_provider=PaymentProvider.MERCADO_PAGO,
        mercado_pago_payment_id="999",
    )
    db_session.add(o)
    db_session.flush()
    body = GuestOrderCreate(
        album_id=sample_album.id,
        customer_email="a@a.com",
        items=[OrderItemCreate(photo_id=sample_photo.id, price=Decimal("10.00"))],
        payment_method="pix",
        mercado_pago_payment_id=999,
    )
    with pytest.raises(ValueError, match="já foi usado"):
        ensure_gateway_before_order_creates_paid(
            db_session,
            order_data=body,
            total=Decimal("10.00"),
            pay_provider=PaymentProvider.MERCADO_PAGO,
        )


@patch("app.services.checkout_order_verification.verify_mercado_pago_payment_for_order")
@patch("app.services.checkout_order_verification.MercadoPagoSettingsService")
def test_ensure_mercado_pago_ok_calls_mp_verify(_mp_svc, _verify_fn, db_session, sample_album, sample_photo):
    inst = Mock()
    inst.get_active_credentials.return_value = {"access_token": "tok"}
    _mp_svc.return_value = inst
    body = GuestOrderCreate(
        album_id=sample_album.id,
        customer_email="a@a.com",
        items=[OrderItemCreate(photo_id=sample_photo.id, price=Decimal("10.00"))],
        payment_method="pix",
        mercado_pago_payment_id=1001,
    )
    ensure_gateway_before_order_creates_paid(
        db_session,
        order_data=body,
        total=Decimal("10.00"),
        pay_provider=PaymentProvider.MERCADO_PAGO,
    )
    _verify_fn.assert_called_once()

