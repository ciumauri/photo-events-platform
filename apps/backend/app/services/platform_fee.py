"""Comissão da plataforma sobre o valor bruto pago pelo cliente (MP/Stripe)."""

from __future__ import annotations

from decimal import Decimal


def photographer_net_from_gross(gross: Decimal, fee_percent: Decimal) -> Decimal:
    """
    Valor líquido creditável ao fotógrafo após descontar a percentagem da plataforma
    sobre o total do pedido (o que o cliente pagou).
    """
    g = Decimal(str(gross)).quantize(Decimal("0.01"))
    if fee_percent <= 0:
        return g
    pct = (Decimal(str(fee_percent)) / Decimal("100")).quantize(Decimal("0.0001"))
    net = g * (Decimal("1") - pct)
    return net.quantize(Decimal("0.01"))
