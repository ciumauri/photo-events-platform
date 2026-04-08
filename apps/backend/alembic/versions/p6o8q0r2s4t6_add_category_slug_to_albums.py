"""Add category_slug to albums (opção exata do catálogo, ex. mountain-bike)

Revision ID: p6o8q0r2s4t6
Revises: n5o7p9q1r3s5
Create Date: 2026-04-01

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "p6o8q0r2s4t6"
down_revision: Union[str, None] = "n5o7p9q1r3s5"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("albums", sa.Column("category_slug", sa.String(length=128), nullable=True))


def downgrade() -> None:
    op.drop_column("albums", "category_slug")
