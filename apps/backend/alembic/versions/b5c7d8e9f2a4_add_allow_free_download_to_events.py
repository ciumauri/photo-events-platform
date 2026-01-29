"""add_allow_free_download_to_events

Revision ID: b5c7d8e9f2a4
Revises: 54afe9184888
Create Date: 2026-01-28 22:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'b5c7d8e9f2a4'
down_revision: Union[str, None] = '54afe9184888'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Adicionar coluna allow_free_download na tabela events
    op.add_column('events', sa.Column('allow_free_download', sa.Boolean(), nullable=False, server_default='false'))


def downgrade() -> None:
    # Remover coluna allow_free_download
    op.drop_column('events', 'allow_free_download')
