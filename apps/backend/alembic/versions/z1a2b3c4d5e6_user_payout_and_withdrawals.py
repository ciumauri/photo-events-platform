"""Dados PIX para repasse (users) e pedidos de saque.

Revision ID: z1a2b3c4d5e6
Revises: y3a4b5c6d7e8
Create Date: 2026-04-30

"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

from sqlalchemy.dialects import postgresql

revision: str = "z1a2b3c4d5e6"
down_revision: Union[str, None] = "y3a4b5c6d7e8"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    is_pg = bind.dialect.name == "postgresql"
    uu = postgresql.UUID(as_uuid=True) if is_pg else sa.CHAR(36)

    op.add_column("users", sa.Column("payout_pix_key", sa.String(255), nullable=True))
    op.add_column("users", sa.Column("payout_pix_key_type", sa.String(32), nullable=True))
    op.add_column("users", sa.Column("payout_account_holder", sa.String(200), nullable=True))

    op.create_table(
        "withdrawal_requests",
        sa.Column("id", uu, primary_key=True, nullable=False),
        sa.Column("user_id", uu, sa.ForeignKey("users.id"), nullable=False),
        sa.Column("album_id", uu, sa.ForeignKey("albums.id"), nullable=False),
        sa.Column("amount_brl", sa.Numeric(12, 2), nullable=False),
        sa.Column("pix_key_snapshot", sa.String(255), nullable=False),
        sa.Column("pix_key_type_snapshot", sa.String(32), nullable=True),
        sa.Column("account_holder_snapshot", sa.String(200), nullable=True),
        sa.Column("status", sa.String(20), nullable=False, server_default="PENDING"),
        sa.Column("admin_notes", sa.String(500), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("processed_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index("ix_withdrawal_requests_user_id", "withdrawal_requests", ["user_id"])
    op.create_index("ix_withdrawal_requests_album_id", "withdrawal_requests", ["album_id"])
    op.create_index("ix_withdrawal_requests_status", "withdrawal_requests", ["status"])


def downgrade() -> None:
    op.drop_index("ix_withdrawal_requests_status", table_name="withdrawal_requests")
    op.drop_index("ix_withdrawal_requests_album_id", table_name="withdrawal_requests")
    op.drop_index("ix_withdrawal_requests_user_id", table_name="withdrawal_requests")
    op.drop_table("withdrawal_requests")
    op.drop_column("users", "payout_account_holder")
    op.drop_column("users", "payout_pix_key_type")
    op.drop_column("users", "payout_pix_key")
