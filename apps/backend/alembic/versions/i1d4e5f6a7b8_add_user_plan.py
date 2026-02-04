"""add user plan (FREE, PRO, PRO_PLUS, ENTERPRISE) for IA access control

Revision ID: i1d4e5f6a7b8
Revises: h0c3d4e5f6a7
Create Date: 2026-02-04

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "i1d4e5f6a7b8"
down_revision: Union[str, None] = "h0c3d4e5f6a7"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute(
        "CREATE TYPE userplan AS ENUM ('FREE', 'PRO', 'PRO_PLUS', 'ENTERPRISE')"
    )
    op.add_column(
        "users",
        sa.Column("plan", sa.Enum("FREE", "PRO", "PRO_PLUS", "ENTERPRISE", name="userplan", create_type=False), nullable=False, server_default=sa.text("'FREE'::userplan")),
    )


def downgrade() -> None:
    op.drop_column("users", "plan")
    op.execute("DROP TYPE IF EXISTS userplan")
