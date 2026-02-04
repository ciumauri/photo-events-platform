"""Drop nano_banana tables (feature extinta)

Revision ID: j2e5f6a7b8c9
Revises: i1d4e5f6a7b8
Create Date: 2026-02

"""
from typing import Sequence, Union

from alembic import op


revision: str = "j2e5f6a7b8c9"
down_revision: Union[str, None] = "i1d4e5f6a7b8"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Nano Banana foi extinto do sistema; remove tabelas se existirem
    op.execute("DROP TABLE IF EXISTS nano_banana_usage CASCADE")
    op.execute("DROP TABLE IF EXISTS nano_banana_transactions CASCADE")
    op.execute("DROP TABLE IF EXISTS nano_banana_tokens CASCADE")


def downgrade() -> None:
    # Não recriar tabelas do Nano Banana (feature extinta)
    pass
