"""Add photo processing queue fields (Celery / staging)

Revision ID: m4n6o8p0q2r4
Revises: k3f5g7h8i9j0
Create Date: 2026-04-01

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "m4n6o8p0q2r4"
down_revision: Union[str, None] = "k3f5g7h8i9j0"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "photos",
        sa.Column("processing_status", sa.String(length=32), nullable=False, server_default="ready"),
    )
    op.add_column("photos", sa.Column("staging_path", sa.String(), nullable=True))
    op.add_column("photos", sa.Column("processing_error", sa.Text(), nullable=True))
    op.add_column("photos", sa.Column("celery_task_id", sa.String(length=255), nullable=True))
    op.add_column(
        "photos",
        sa.Column("ai_style", sa.String(length=64), nullable=False, server_default="enhance"),
    )
    op.alter_column("photos", "original_path", existing_type=sa.String(), nullable=True)
    op.alter_column("photos", "watermark_path", existing_type=sa.String(), nullable=True)
    op.alter_column("photos", "processing_status", server_default=None)


def downgrade() -> None:
    op.drop_column("photos", "ai_style")
    op.drop_column("photos", "celery_task_id")
    op.drop_column("photos", "processing_error")
    op.drop_column("photos", "staging_path")
    op.drop_column("photos", "processing_status")
    op.alter_column("photos", "watermark_path", existing_type=sa.String(), nullable=False)
    op.alter_column("photos", "original_path", existing_type=sa.String(), nullable=False)
