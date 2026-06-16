"""Testes para API do dashboard do fotógrafo."""

import pytest
from uuid import uuid4
from decimal import Decimal
from datetime import datetime, timedelta

from fastapi import status

from app.models.user import User, UserRole
from app.models.album import Album, AlbumStatus
from app.models.photo import Photo
from app.models.order import Order, OrderStatus


class TestDashboardStats:
    """Testes para GET /api/dashboard/stats."""

    def test_stats_unauthorized(self, client):
        """Sem token retorna 401."""
        response = client.get("/api/dashboard/stats")
        assert response.status_code == status.HTTP_401_UNAUTHORIZED

    def test_stats_forbidden_client_role(self, client, sample_user):
        """Cliente (não fotógrafo) retorna 403."""
        from app.core.auth import create_access_token
        token = create_access_token({
            "sub": str(sample_user.id),
            "email": sample_user.email,
            "role": sample_user.role.value,
        })
        response = client.get(
            "/api/dashboard/stats",
            headers={"Authorization": f"Bearer {token}"},
        )
        assert response.status_code == status.HTTP_403_FORBIDDEN

    def test_stats_empty_no_albums(self, client, sample_photographer_token):
        """Fotógrafo sem álbuns recebe totais zerados."""
        response = client.get(
            "/api/dashboard/stats",
            headers={"Authorization": f"Bearer {sample_photographer_token}"},
        )
        assert response.status_code == status.HTTP_200_OK
        data = response.json()
        assert data["total_albums"] == 0
        assert data["total_photos"] == 0
        assert data["total_sales"] == 0
        assert data["total_revenue"] == "0"
        assert data["pending_withdrawal"] == "0"
        assert data["recent_sales"] == []

    def test_stats_with_albums_and_photos(
        self, client, db_session, sample_photographer, sample_photographer_token, sample_album
    ):
        """Fotógrafo com álbum e fotos vê total_albums e total_photos."""
        # sample_album já pertence ao sample_photographer
        photo = Photo(
            id=uuid4(),
            album_id=sample_album.id,
            original_path="s3://b/p1.jpg",
            watermark_path="s3://b/w1.jpg",
        )
        db_session.add(photo)
        db_session.flush()

        response = client.get(
            "/api/dashboard/stats",
            headers={"Authorization": f"Bearer {sample_photographer_token}"},
        )
        assert response.status_code == status.HTTP_200_OK
        data = response.json()
        assert data["total_albums"] >= 1
        assert data["total_photos"] >= 1
        assert data["total_sales"] == 0
        assert data["total_revenue"] == "0"
        assert data["recent_sales"] == []
        assert len(data["album_performance"]) >= 1
        perf_row = next(p for p in data["album_performance"] if p["album_id"] == str(sample_album.id))
        assert perf_row["total_photos"] >= 1
        assert perf_row["photos_sold"] == 0

    def test_stats_with_paid_orders_and_recent_sales(
        self, client, db_session, sample_photographer, sample_photographer_token,
        sample_album, sample_user
    ):
        """Pedidos PAID entram em total_sales, total_revenue e recent_sales."""
        order1 = Order(
            id=uuid4(),
            user_id=sample_user.id,
            album_id=sample_album.id,
            total_amount=Decimal("50.00"),
            status=OrderStatus.PAID,
        )
        order2 = Order(
            id=uuid4(),
            user_id=None,
            customer_email="guest@example.com",
            album_id=sample_album.id,
            total_amount=Decimal("30.00"),
            status=OrderStatus.PAID,
        )
        db_session.add_all([order1, order2])
        db_session.flush()

        response = client.get(
            "/api/dashboard/stats",
            headers={"Authorization": f"Bearer {sample_photographer_token}"},
        )
        assert response.status_code == status.HTTP_200_OK
        data = response.json()
        assert data["total_sales"] == 2
        # Bruto 80,00; comissão 10% da plataforma → líquido 72,00 para o fotógrafo
        assert Decimal(data["total_revenue"]) == Decimal("72.00")
        assert len(data["recent_sales"]) == 2
        net_amounts = {Decimal(s["amount"]) for s in data["recent_sales"]}
        assert net_amounts == {Decimal("45.00"), Decimal("27.00")}
        # recent_sales: um com customer_name do user (email), outro com customer_email
        names = {s["customer_name"] for s in data["recent_sales"]}
        assert "client@example.com" in names or sample_user.email in names
        assert "guest@example.com" in names
        assert len(data["album_performance"]) >= 1
        perf_row = next(p for p in data["album_performance"] if p["album_id"] == str(sample_album.id))
        assert Decimal(perf_row["revenue"]) == Decimal("72.00")

    def test_stats_album_performance_counts_sold_photos(
        self, client, db_session, sample_photographer_token, sample_album
    ):
        """album_performance agrega fotos vendidas e faturamento por álbum raiz."""
        from app.models.order import OrderItem

        photo = Photo(
            id=uuid4(),
            album_id=sample_album.id,
            original_path="s3://b/p2.jpg",
            watermark_path="s3://b/w2.jpg",
        )
        order = Order(
            id=uuid4(),
            album_id=sample_album.id,
            total_amount=Decimal("20.00"),
            status=OrderStatus.PAID,
        )
        db_session.add_all([photo, order])
        db_session.flush()
        db_session.add(
            OrderItem(
                id=uuid4(),
                order_id=order.id,
                photo_id=photo.id,
                price=Decimal("20.00"),
            )
        )
        db_session.flush()

        response = client.get(
            "/api/dashboard/stats",
            headers={"Authorization": f"Bearer {sample_photographer_token}"},
        )
        assert response.status_code == status.HTTP_200_OK
        perf_row = next(
            p for p in response.json()["album_performance"] if p["album_id"] == str(sample_album.id)
        )
        assert perf_row["photos_sold"] == 1
        assert perf_row["total_photos"] >= 1
        assert perf_row["conversion_rate"] > 0
        assert Decimal(perf_row["revenue"]) == Decimal("18.00")

    def test_stats_pending_orders_not_counted(
        self, client, db_session, sample_photographer_token, sample_album
    ):
        """Pedidos PENDING não entram em vendas/receita."""
        order = Order(
            id=uuid4(),
            album_id=sample_album.id,
            total_amount=Decimal("100.00"),
            status=OrderStatus.PENDING,
        )
        db_session.add(order)
        db_session.flush()

        response = client.get(
            "/api/dashboard/stats",
            headers={"Authorization": f"Bearer {sample_photographer_token}"},
        )
        assert response.status_code == status.HTTP_200_OK
        data = response.json()
        assert data["total_sales"] == 0
        assert Decimal(data["total_revenue"]) == Decimal("0")

    def test_stats_admin_can_see_own(self, client, sample_admin_token, sample_admin, sample_album):
        """Admin pode acessar dashboard (vê seus próprios dados se tiver álbum)."""
        # Admin sem álbum: zeros
        response = client.get(
            "/api/dashboard/stats",
            headers={"Authorization": f"Bearer {sample_admin_token}"},
        )
        assert response.status_code == status.HTTP_200_OK
        data = response.json()
        assert "total_albums" in data
        assert "recent_sales" in data


class TestDashboardWallet:
    """Testes para GET /api/dashboard/wallet."""

    def test_wallet_unauthorized(self, client):
        """Sem token retorna 401."""
        response = client.get("/api/dashboard/wallet")
        assert response.status_code == status.HTTP_401_UNAUTHORIZED

    def test_wallet_empty_no_albums(self, client, sample_photographer_token):
        """Fotógrafo sem álbuns recebe saldo zerado e albums vazio."""
        response = client.get(
            "/api/dashboard/wallet",
            headers={"Authorization": f"Bearer {sample_photographer_token}"},
        )
        assert response.status_code == status.HTTP_200_OK
        data = response.json()
        assert data["total_balance"] == "0"
        assert data["available_balance"] == "0"
        assert data["pending_balance"] == "0"
        assert data["albums"] == []

    def test_wallet_with_paid_orders(
        self, client, db_session, sample_photographer_token, sample_album
    ):
        """Saldo por álbum a partir de pedidos PAID."""
        order1 = Order(
            id=uuid4(),
            album_id=sample_album.id,
            total_amount=Decimal("25.00"),
            status=OrderStatus.PAID,
        )
        order2 = Order(
            id=uuid4(),
            album_id=sample_album.id,
            total_amount=Decimal("15.00"),
            status=OrderStatus.PAID,
        )
        db_session.add_all([order1, order2])
        db_session.flush()

        response = client.get(
            "/api/dashboard/wallet",
            headers={"Authorization": f"Bearer {sample_photographer_token}"},
        )
        assert response.status_code == status.HTTP_200_OK
        data = response.json()
        # Bruto 40,00 → líquido 36,00 (10%)
        assert Decimal(data["total_balance"]) == Decimal("36.00")
        assert len(data["albums"]) == 1
        assert data["albums"][0]["album_name"] == sample_album.name
        assert Decimal(data["albums"][0]["total_sales"]) == Decimal("36.00")

    def test_wallet_pending_orders_not_counted(
        self, client, db_session, sample_photographer_token, sample_album
    ):
        """Pedidos PENDING não entram no saldo."""
        order = Order(
            id=uuid4(),
            album_id=sample_album.id,
            total_amount=Decimal("99.00"),
            status=OrderStatus.PENDING,
        )
        db_session.add(order)
        db_session.flush()

        response = client.get(
            "/api/dashboard/wallet",
            headers={"Authorization": f"Bearer {sample_photographer_token}"},
        )
        assert response.status_code == status.HTTP_200_OK
        data = response.json()
        assert Decimal(data["total_balance"]) == Decimal("0")
        assert data["albums"] == []
