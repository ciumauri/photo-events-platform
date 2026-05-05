"""Tabela photo_checkout_group_sessions (1 pagamento → N pedidos).

Revision ID: a1b2c3d4e5f7
Revises: z1a2b3c4d5e6
Create Date: 2026-05-05

"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "a1b2c3d4e5f7"
down_revision: Union[str, None] = "z1a2b3c4d5e6"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    is_pg = bind.dialect.name == "postgresql"
    uu = postgresql.UUID(as_uuid=True) if is_pg else sa.CHAR(36)
    op.create_table(
        "photo_checkout_group_sessions",
        sa.Column("id", uu, primary_key=True, nullable=False),
        sa.Column("customer_email", sa.String(256), nullable=False),
        sa.Column("customer_name", sa.String(200), nullable=True),
        sa.Column("payer_document_hash", sa.String(64), nullable=True),
        sa.Column("payer_document_last4", sa.String(4), nullable=True),
        sa.Column("user_id", uu, sa.ForeignKey("users.id"), nullable=True),
        sa.Column("items_json", sa.Text(), nullable=False),
        sa.Column("expected_total", sa.Numeric(10, 2), nullable=False),
        sa.Column("mercado_pago_payment_id", sa.String(32), nullable=True),
        sa.Column("stripe_payment_intent_id", sa.String(100), nullable=True),
        sa.Column("order_ids_json", sa.Text(), nullable=True),
        sa.Column("status", sa.String(20), nullable=False, server_default="PENDING"),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
    )
    op.create_index(
        "ix_pcgs_mercadopago_pid", "photo_checkout_group_sessions", ["mercado_pago_payment_id"], unique=True
    )
    op.create_index(
        "ix_pcgs_stripe_pi", "photo_checkout_group_sessions", ["stripe_payment_intent_id"], unique=True
    )
    op.create_index(
        "ix_pcgs_doc_hash", "photo_checkout_group_sessions", ["payer_document_hash"], unique=False
    )


def downgrade() -> None:
    op.drop_index("ix_pcgs_doc_hash", table_name="photo_checkout_group_sessions")
    op.drop_index("ix_pcgs_stripe_pi", table_name="photo_checkout_group_sessions")
    op.drop_index("ix_pcgs_mercadopago_pid", table_name="photo_checkout_group_sessions")
    op.drop_table("photo_checkout_group_sessions")

