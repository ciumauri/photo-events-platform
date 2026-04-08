"""Add visible_in_public_list to albums (listagem pública home / perfil)

Revision ID: s0t2u4v6w8x0
Revises: r8s0t2u4v6w8
Create Date: 2026-04-01

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "s0t2u4v6w8x0"
down_revision: Union[str, None] = "r8s0t2u4v6w8"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "albums",
        sa.Column(
            "visible_in_public_list",
            sa.Boolean(),
            nullable=False,
            server_default=sa.true(),
        ),
    )
    op.alter_column(
        "albums",
        "visible_in_public_list",
        server_default=sa.false(),
    )


def downgrade() -> None:
    op.drop_column("albums", "visible_in_public_list")
