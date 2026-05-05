"""Garante colunas payer_document_* em photo_checkout_group_sessions.

Bases que aplicaram uma revisão antiga de a1b2c3d4e5f7 (tabela sem documento do
pagador) ficam alinhadas com o modelo. Em instalações novas, a1b2c3d4e5f7 já
cria as colunas e esta migração não altera nada.

Revision ID: c3d4e5f6a7b0
Revises: a1b2c3d4e5f7
Create Date: 2026-05-03

"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy import inspect

revision: str = "c3d4e5f6a7b0"
down_revision: Union[str, None] = "a1b2c3d4e5f7"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    conn = op.get_bind()
    inspector = inspect(conn)
    if not inspector.has_table("photo_checkout_group_sessions"):
        return

    cols = {c["name"] for c in inspector.get_columns("photo_checkout_group_sessions")}
    if "payer_document_hash" not in cols:
        op.add_column(
            "photo_checkout_group_sessions",
            sa.Column("payer_document_hash", sa.String(64), nullable=True),
        )
    if "payer_document_last4" not in cols:
        op.add_column(
            "photo_checkout_group_sessions",
            sa.Column("payer_document_last4", sa.String(4), nullable=True),
        )

    inspector = inspect(conn)
    idx_names = {ix["name"] for ix in inspector.get_indexes("photo_checkout_group_sessions")}
    if "ix_pcgs_doc_hash" not in idx_names:
        op.create_index(
            "ix_pcgs_doc_hash",
            "photo_checkout_group_sessions",
            ["payer_document_hash"],
            unique=False,
        )


def downgrade() -> None:
    pass
