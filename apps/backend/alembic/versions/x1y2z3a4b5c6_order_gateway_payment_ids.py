"""Colunas de comprovativo Mercado Pago / Stripe em orders.

Revision ID: x1y2z3a4b5c6
Revises: w4x6y8z0a2b4
Create Date: 2026-04-30

"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "x1y2z3a4b5c6"
down_revision: Union[str, None] = "w4x6y8z0a2b4"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("orders", sa.Column("mercado_pago_payment_id", sa.String(length=32), nullable=True))
    op.add_column("orders", sa.Column("stripe_payment_intent_id", sa.String(length=100), nullable=True))
    op.create_index(
        "ix_orders_mercado_pago_payment_id",
        "orders",
        ["mercado_pago_payment_id"],
        unique=True,
    )
    op.create_index(
        "ix_orders_stripe_payment_intent_id",
        "orders",
        ["stripe_payment_intent_id"],
        unique=True,
    )


def downgrade() -> None:
    op.drop_index("ix_orders_stripe_payment_intent_id", table_name="orders")
    op.drop_index("ix_orders_mercado_pago_payment_id", table_name="orders")
    op.drop_column("orders", "stripe_payment_intent_id")
    op.drop_column("orders", "mercado_pago_payment_id")

