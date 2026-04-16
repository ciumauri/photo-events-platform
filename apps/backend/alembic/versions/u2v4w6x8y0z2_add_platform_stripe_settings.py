"""Tabela platform_stripe_settings (chaves Stripe admin, modo live/test).

Revision ID: u2v4w6x8y0z2
Revises: s0t2u4v6w8x0
Create Date: 2026-04-01

"""

import json
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op


revision: str = "u2v4w6x8y0z2"
down_revision: Union[str, None] = "s0t2u4v6w8x0"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


_DEFAULT_TIERS = [
    {"sales_min_brl": 0, "sales_max_brl": 10000, "platform_fee_percent": 18},
    {"sales_min_brl": 10000, "sales_max_brl": 50000, "platform_fee_percent": 12},
    {"sales_min_brl": 50000, "sales_max_brl": None, "platform_fee_percent": 7},
]


def upgrade() -> None:
    op.create_table(
        "platform_stripe_settings",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("stripe_mode", sa.String(length=8), nullable=False, server_default="test"),
        sa.Column("stripe_live_publishable_key", sa.Text(), nullable=True),
        sa.Column("stripe_live_secret_encrypted", sa.Text(), nullable=True),
        sa.Column("stripe_live_webhook_secret_encrypted", sa.Text(), nullable=True),
        sa.Column("stripe_test_publishable_key", sa.Text(), nullable=True),
        sa.Column("stripe_test_secret_encrypted", sa.Text(), nullable=True),
        sa.Column("stripe_test_webhook_secret_encrypted", sa.Text(), nullable=True),
        sa.Column("commission_tiers_json", sa.Text(), nullable=True),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
    )
    tiers = json.dumps(_DEFAULT_TIERS)
    op.get_bind().execute(
        sa.text(
            "INSERT INTO platform_stripe_settings (id, stripe_mode, commission_tiers_json) "
            "VALUES (1, 'test', :j)"
        ),
        {"j": tiers},
    )


def downgrade() -> None:
    op.drop_table("platform_stripe_settings")
