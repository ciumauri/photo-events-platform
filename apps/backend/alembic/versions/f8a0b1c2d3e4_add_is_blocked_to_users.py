"""add is_blocked and block_reason to users

Revision ID: f8a0b1c2d3e4
Revises: e7f9a1b2c3d4
Create Date: 2025-01-30

"""
from alembic import op
import sqlalchemy as sa


revision = "f8a0b1c2d3e4"
down_revision = "e7f9a1b2c3d4"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("users", sa.Column("is_blocked", sa.Boolean(), nullable=False, server_default="false"))
    op.add_column("users", sa.Column("block_reason", sa.String(500), nullable=True))


def downgrade() -> None:
    op.drop_column("users", "block_reason")
    op.drop_column("users", "is_blocked")
