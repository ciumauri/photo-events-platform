"""Add parent_album_id and allows_subalbums to albums

Revision ID: n5o7p9q1r3s5
Revises: m4n6o8p0q2r4
Create Date: 2026-04-01

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "n5o7p9q1r3s5"
down_revision: Union[str, None] = "m4n6o8p0q2r4"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "albums",
        sa.Column("allows_subalbums", sa.Boolean(), nullable=False, server_default="false"),
    )
    op.add_column("albums", sa.Column("parent_album_id", sa.UUID(as_uuid=True), nullable=True))
    op.create_foreign_key(
        "fk_albums_parent_album_id_albums",
        "albums",
        "albums",
        ["parent_album_id"],
        ["id"],
        ondelete="RESTRICT",
    )
    op.create_index("ix_albums_parent_album_id", "albums", ["parent_album_id"])
    op.alter_column("albums", "allows_subalbums", server_default=None)


def downgrade() -> None:
    op.drop_index("ix_albums_parent_album_id", table_name="albums")
    op.drop_constraint("fk_albums_parent_album_id_albums", "albums", type_="foreignkey")
    op.drop_column("albums", "parent_album_id")
    op.drop_column("albums", "allows_subalbums")
