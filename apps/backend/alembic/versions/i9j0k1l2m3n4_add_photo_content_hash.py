"""add photo content_hash for duplicate detection

Revision ID: i9j0k1l2m3n4
Revises: h8i9j0k1l2m3
Create Date: 2026-06-20
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op


revision: str = "i9j0k1l2m3n4"
down_revision: Union[str, None] = "h8i9j0k1l2m3"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("photos", sa.Column("content_hash", sa.String(length=64), nullable=True))
    op.create_index("ix_photos_content_hash", "photos", ["content_hash"], unique=False)
    op.create_index(
        "uq_photos_album_content_hash_active",
        "photos",
        ["album_id", "content_hash"],
        unique=True,
        postgresql_where=sa.text(
            "content_hash IS NOT NULL AND processing_status <> 'failed'"
        ),
        sqlite_where=sa.text("content_hash IS NOT NULL AND processing_status <> 'failed'"),
    )


def downgrade() -> None:
    op.drop_index("uq_photos_album_content_hash_active", table_name="photos")
    op.drop_index("ix_photos_content_hash", table_name="photos")
    op.drop_column("photos", "content_hash")
