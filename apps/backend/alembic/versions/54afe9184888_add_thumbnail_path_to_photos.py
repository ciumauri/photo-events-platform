"""add_thumbnail_path_to_photos

Revision ID: 54afe9184888
Revises: c4d8e9f1a2b3
Create Date: 2026-01-28 20:52:01.709850

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '54afe9184888'
down_revision: Union[str, None] = 'c4d8e9f1a2b3'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Adicionar coluna thumbnail_path na tabela photos
    op.add_column('photos', sa.Column('thumbnail_path', sa.String(), nullable=True))


def downgrade() -> None:
    # Remover coluna thumbnail_path
    op.drop_column('photos', 'thumbnail_path')
