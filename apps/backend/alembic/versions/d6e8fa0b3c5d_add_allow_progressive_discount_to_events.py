"""add_allow_progressive_discount_to_events

Revision ID: d6e8fa0b3c5d
Revises: b5c7d8e9f2a4
Create Date: 2026-01-29

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "d6e8fa0b3c5d"
down_revision: Union[str, None] = "b5c7d8e9f2a4"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "events",
        sa.Column("allow_progressive_discount", sa.Boolean(), nullable=False, server_default="false"),
    )


def downgrade() -> None:
    op.drop_column("events", "allow_progressive_discount")
