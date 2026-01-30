"""rename events to albums and event_id to album_id

Revision ID: g9b2c3d4e5f6
Revises: f8a0b1c2d3e4
Create Date: 2025-01-30

"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "g9b2c3d4e5f6"
down_revision = "f8a0b1c2d3e4"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Renomear tabela events -> albums
    op.rename_table("events", "albums")

    # photos: remover FK, renomear coluna, recriar FK para albums
    op.drop_constraint("photos_event_id_fkey", "photos", type_="foreignkey")
    op.alter_column(
        "photos",
        "event_id",
        new_column_name="album_id",
    )
    op.create_foreign_key(
        "photos_album_id_fkey",
        "photos",
        "albums",
        ["album_id"],
        ["id"],
    )

    # orders: remover FK, renomear coluna, recriar FK para albums
    op.drop_constraint("orders_event_id_fkey", "orders", type_="foreignkey")
    op.alter_column(
        "orders",
        "event_id",
        new_column_name="album_id",
    )
    op.create_foreign_key(
        "orders_album_id_fkey",
        "orders",
        "albums",
        ["album_id"],
        ["id"],
    )


def downgrade() -> None:
    # orders: reverter para event_id
    op.drop_constraint("orders_album_id_fkey", "orders", type_="foreignkey")
    op.alter_column(
        "orders",
        "album_id",
        new_column_name="event_id",
    )
    op.create_foreign_key(
        "orders_event_id_fkey",
        "orders",
        "albums",
        ["event_id"],
        ["id"],
    )

    # photos: reverter para event_id
    op.drop_constraint("photos_album_id_fkey", "photos", type_="foreignkey")
    op.alter_column(
        "photos",
        "album_id",
        new_column_name="event_id",
    )
    op.create_foreign_key(
        "photos_event_id_fkey",
        "photos",
        "albums",
        ["event_id"],
        ["id"],
    )

    # Renomear tabela albums -> events
    op.rename_table("albums", "events")
