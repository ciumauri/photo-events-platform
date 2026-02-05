"""Add deleted_at to albums and users (soft delete - LGPD)

Revision ID: k3f5g7h8i9j0
Revises: j2e5f6a7b8c9
Create Date: 2026-02

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "k3f5g7h8i9j0"
down_revision: Union[str, None] = "j2e5f6a7b8c9"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("albums", sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column("users", sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True))


def downgrade() -> None:
    op.drop_column("users", "deleted_at")
    op.drop_column("albums", "deleted_at")
