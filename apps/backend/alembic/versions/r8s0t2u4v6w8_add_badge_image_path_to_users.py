"""Add badge_image_path to users (foto do badge na listagem)

Revision ID: r8s0t2u4v6w8
Revises: p6o8q0r2s4t6
Create Date: 2026-04-01

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "r8s0t2u4v6w8"
down_revision: Union[str, None] = "p6o8q0r2s4t6"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("users", sa.Column("badge_image_path", sa.String(), nullable=True))


def downgrade() -> None:
    op.drop_column("users", "badge_image_path")
