"""Tabela platform_payment_routing e valor STRIPE no enum paymentprovider.

Revision ID: w4x6y8z0a2b4
Revises: v3w5x7y9z1a3
Create Date: 2026-04-29

"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "w4x6y8z0a2b4"
down_revision: Union[str, None] = "v3w5x7y9z1a3"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    if bind.dialect.name == "postgresql":
        conn = op.get_bind()
        res = conn.execute(
            sa.text(
                "SELECT 1 FROM pg_enum e "
                "JOIN pg_type t ON e.enumtypid = t.oid "
                "WHERE t.typname = 'paymentprovider' AND e.enumlabel = 'STRIPE'"
            )
        )
        if res.first() is None:
            op.execute(sa.text("ALTER TYPE paymentprovider ADD VALUE 'STRIPE'"))

    op.create_table(
        "platform_payment_routing",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("pix_provider", sa.String(length=20), nullable=False, server_default="mercado_pago"),
        sa.Column("card_provider", sa.String(length=20), nullable=False, server_default="stripe"),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
    )
    op.get_bind().execute(
        sa.text("INSERT INTO platform_payment_routing (id, pix_provider, card_provider) VALUES (1, 'mercado_pago', 'stripe')")
    )


def downgrade() -> None:
    op.drop_table("platform_payment_routing")
    # PostgreSQL não remove valor de ENUM de forma simples; omitir reversão do tipo
