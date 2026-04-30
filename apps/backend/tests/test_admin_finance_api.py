"""Testes GET /api/admin/finance/*."""

import pytest
from uuid import uuid4
from decimal import Decimal

from fastapi import status

from app.models.order import Order, OrderStatus, PaymentProvider


class TestAdminFinanceSummary:
    def test_summary_forbidden_non_admin(self, client, sample_photographer_token):
        r = client.get("/api/admin/finance/summary", headers={"Authorization": f"Bearer {sample_photographer_token}"})
        assert r.status_code == status.HTTP_403_FORBIDDEN

    def test_summary_empty(self, client, sample_admin_token):
        r = client.get("/api/admin/finance/summary", headers={"Authorization": f"Bearer {sample_admin_token}"})
        assert r.status_code == status.HTTP_200_OK
        data = r.json()
        assert data["paid_orders_count"] == 0
        assert Decimal(data["total_gross_brl"]) == Decimal("0")
        assert Decimal(data["total_platform_fee_brl"]) == Decimal("0")

    def test_summary_with_paid_orders(
        self, client, db_session, sample_admin_token, sample_album, sample_user
    ):
        o1 = Order(
            id=uuid4(),
            user_id=sample_user.id,
            album_id=sample_album.id,
            total_amount=Decimal("100.00"),
            status=OrderStatus.PAID,
            payment_provider=PaymentProvider.MERCADO_PAGO,
        )
        o2 = Order(
            id=uuid4(),
            album_id=sample_album.id,
            total_amount=Decimal("50.00"),
            status=OrderStatus.PAID,
            payment_provider=PaymentProvider.STRIPE,
            customer_email="g@ex.com",
        )
        db_session.add_all([o1, o2])
        db_session.flush()

        r = client.get("/api/admin/finance/summary", headers={"Authorization": f"Bearer {sample_admin_token}"})
        assert r.status_code == status.HTTP_200_OK
        data = r.json()
        assert data["paid_orders_count"] == 2
        assert Decimal(data["total_gross_brl"]) == Decimal("150.00")
        assert "MERCADO_PAGO" in data["by_payment_provider"]
        assert "STRIPE" in data["by_payment_provider"]


class TestAdminFinanceSales:
    def test_sales_lists_row(self, client, db_session, sample_admin_token, sample_album, sample_user):
        o = Order(
            id=uuid4(),
            user_id=sample_user.id,
            album_id=sample_album.id,
            total_amount=Decimal("40.00"),
            status=OrderStatus.PAID,
            mercado_pago_payment_id="999888777",
        )
        db_session.add(o)
        db_session.flush()

        r = client.get("/api/admin/finance/sales", headers={"Authorization": f"Bearer {sample_admin_token}"})
        assert r.status_code == status.HTTP_200_OK
        data = r.json()
        assert data["total"] >= 1
        assert len(data["items"]) >= 1
        row = next(x for x in data["items"] if x["order_id"] == str(o.id))
        assert row["album_name"] == sample_album.name
        assert Decimal(row["gross_amount_brl"]) == Decimal("40.00")
        assert row["mercado_pago_payment_id"] == "999888777"
