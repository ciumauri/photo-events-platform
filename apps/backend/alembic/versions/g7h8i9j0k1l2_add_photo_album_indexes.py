"""Add indexes on photos.album_id for list/count performance

Revision ID: g7h8i9j0k1l2
Revises: f6a7b8c9d0e1
Create Date: 2026-06-16
"""
from typing import Sequence, Union

from alembic import op


revision: str = "g7h8i9j0k1l2"
down_revision: Union[str, None] = "f6a7b8c9d0e1"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_index("ix_photos_album_id", "photos", ["album_id"], unique=False)
    op.create_index(
        "ix_photos_album_id_created_at",
        "photos",
        ["album_id", "created_at"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index("ix_photos_album_id_created_at", table_name="photos")
    op.drop_index("ix_photos_album_id", table_name="photos")
