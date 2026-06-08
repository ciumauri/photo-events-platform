"""Album enrollments and accepts_enrollments flag

Revision ID: e5f6a7b8c9d0
Revises: d4e5f6a7b8c9
Create Date: 2026-06-08

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


revision: str = "e5f6a7b8c9d0"
down_revision: Union[str, None] = "d4e5f6a7b8c9"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute("CREATE TYPE albumenrollmentstatus AS ENUM ('PENDING', 'APPROVED', 'REJECTED')")
    op.add_column(
        "albums",
        sa.Column("accepts_enrollments", sa.Boolean(), nullable=False, server_default=sa.false()),
    )
    op.create_table(
        "album_enrollments",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("album_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column(
            "status",
            postgresql.ENUM(
                "PENDING", "APPROVED", "REJECTED", name="albumenrollmentstatus", create_type=False
            ),
            nullable=False,
            server_default="PENDING",
        ),
        sa.Column("reviewed_by", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("reviewed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["album_id"], ["albums.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["reviewed_by"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("album_id", "user_id", name="uq_album_enrollments_album_user"),
    )
    op.create_index("ix_album_enrollments_album_id", "album_enrollments", ["album_id"])
    op.create_index("ix_album_enrollments_user_id", "album_enrollments", ["user_id"])
    op.create_index("ix_album_enrollments_status", "album_enrollments", ["status"])


def downgrade() -> None:
    op.drop_index("ix_album_enrollments_status", table_name="album_enrollments")
    op.drop_index("ix_album_enrollments_user_id", table_name="album_enrollments")
    op.drop_index("ix_album_enrollments_album_id", table_name="album_enrollments")
    op.drop_table("album_enrollments")
    op.drop_column("albums", "accepts_enrollments")
    op.execute("DROP TYPE albumenrollmentstatus")
