"""Tabela platform_mercado_pago_settings (chaves Mercado Pago admin, modo produção/teste).

Revision ID: v3w5x7y9z1a3
Revises: u2v4w6x8y0z2
Create Date: 2026-04-29

"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "v3w5x7y9z1a3"
down_revision: Union[str, None] = "u2v4w6x8y0z2"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "platform_mercado_pago_settings",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("mp_mode", sa.String(length=12), nullable=False, server_default="test"),
        sa.Column("production_public_key", sa.Text(), nullable=True),
        sa.Column("production_access_token_encrypted", sa.Text(), nullable=True),
        sa.Column("production_webhook_secret_encrypted", sa.Text(), nullable=True),
        sa.Column("test_public_key", sa.Text(), nullable=True),
        sa.Column("test_access_token_encrypted", sa.Text(), nullable=True),
        sa.Column("test_webhook_secret_encrypted", sa.Text(), nullable=True),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
    )
    op.get_bind().execute(
        sa.text("INSERT INTO platform_mercado_pago_settings (id, mp_mode) VALUES (1, 'test')"),
    )


def downgrade() -> None:
    op.drop_table("platform_mercado_pago_settings")
