"""Testes do cálculo de líquido do fotógrafo."""

from decimal import Decimal

from app.services.platform_fee import photographer_net_from_gross


def test_net_ten_percent():
    assert photographer_net_from_gross(Decimal("100.00"), Decimal("10")) == Decimal("90.00")


def test_net_zero_fee():
    assert photographer_net_from_gross(Decimal("10.05"), Decimal("0")) == Decimal("10.05")


def test_net_rounds_cents():
    assert photographer_net_from_gross(Decimal("0.03"), Decimal("10")) == Decimal("0.03")
