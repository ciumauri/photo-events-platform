"""add FUTEBOL CORRIDA CROSSFIT ACADEMIA FESTIVAL to eventcategory enum

Revision ID: h0c3d4e5f6a7
Revises: 1488672ca05a
Create Date: 2026-02-03

"""
from typing import Sequence, Union

from alembic import op


revision: str = "h0c3d4e5f6a7"
down_revision: Union[str, None] = "1488672ca05a"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # PostgreSQL: adicionar novos valores ao enum eventcategory (usado na coluna albums.category)
    op.execute("ALTER TYPE eventcategory ADD VALUE IF NOT EXISTS 'FUTEBOL'")
    op.execute("ALTER TYPE eventcategory ADD VALUE IF NOT EXISTS 'CORRIDA'")
    op.execute("ALTER TYPE eventcategory ADD VALUE IF NOT EXISTS 'CROSSFIT'")
    op.execute("ALTER TYPE eventcategory ADD VALUE IF NOT EXISTS 'ACADEMIA'")
    op.execute("ALTER TYPE eventcategory ADD VALUE IF NOT EXISTS 'FESTIVAL'")


def downgrade() -> None:
    # PostgreSQL não permite remover valores de enum facilmente; deixar os valores no enum
    # (álbuns existentes com essas categorias ficarão com valor órfão até migração futura)
    pass
