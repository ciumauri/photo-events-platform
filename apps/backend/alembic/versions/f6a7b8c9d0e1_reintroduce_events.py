"""Reintroduce events table and event-level permissions

Revision ID: f6a7b8c9d0e1
Revises: e5f6a7b8c9d0
Create Date: 2026-06-08

Hierarchy: Evento → Álbum → Pasta (subálbum com parent_album_id)
Ex.: São João 2026 → São Gonçalo → dia 1
"""
from typing import Sequence, Union
import uuid

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


revision: str = "f6a7b8c9d0e1"
down_revision: Union[str, None] = "e5f6a7b8c9d0"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "events",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("organizer_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("name", sa.String(), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("start_date", sa.DateTime(timezone=True), nullable=False),
        sa.Column("end_date", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "status",
            postgresql.ENUM("DRAFT", "PUBLISHED", "ARCHIVED", name="eventstatus", create_type=False),
            nullable=False,
            server_default="DRAFT",
        ),
        sa.Column("location", sa.String(), nullable=True),
        sa.Column("cover_image", sa.String(), nullable=True),
        sa.Column(
            "category",
            postgresql.ENUM(
                "CASAMENTO", "FORMATURA", "FESTA", "FESTIVAL", "CORPORATIVO",
                "FUTEBOL", "CORRIDA", "CROSSFIT", "ACADEMIA", "OUTRO",
                name="eventcategory", create_type=False,
            ),
            nullable=True,
        ),
        sa.Column("category_slug", sa.String(length=128), nullable=True),
        sa.Column("price_per_photo", sa.Numeric(10, 2), nullable=True),
        sa.Column("allow_free_download", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("allow_progressive_discount", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("accepts_enrollments", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("visible_in_public_list", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(["organizer_id"], ["users.id"]),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_events_organizer_id", "events", ["organizer_id"])

    op.add_column("albums", sa.Column("event_id", postgresql.UUID(as_uuid=True), nullable=True))
    op.create_foreign_key(
        "fk_albums_event_id_events",
        "albums",
        "events",
        ["event_id"],
        ["id"],
        ondelete="SET NULL",
    )
    op.create_index("ix_albums_event_id", "albums", ["event_id"])

    op.create_table(
        "event_members",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("event_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("invited_by", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["event_id"], ["events.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["invited_by"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("event_id", "user_id", name="uq_event_members_event_user"),
    )
    op.create_index("ix_event_members_event_id", "event_members", ["event_id"])
    op.create_index("ix_event_members_user_id", "event_members", ["user_id"])

    op.create_table(
        "event_enrollments",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("event_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column(
            "status",
            postgresql.ENUM("PENDING", "APPROVED", "REJECTED", name="albumenrollmentstatus", create_type=False),
            nullable=False,
            server_default="PENDING",
        ),
        sa.Column("reviewed_by", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("reviewed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["event_id"], ["events.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["reviewed_by"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("event_id", "user_id", name="uq_event_enrollments_event_user"),
    )
    op.create_index("ix_event_enrollments_event_id", "event_enrollments", ["event_id"])
    op.create_index("ix_event_enrollments_user_id", "event_enrollments", ["user_id"])

    op.create_table(
        "event_invitations",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("event_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("token", sa.String(length=64), nullable=False),
        sa.Column("email", sa.String(), nullable=True),
        sa.Column("invited_by", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("accepted_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("accepted_by_user_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["event_id"], ["events.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["invited_by"], ["users.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["accepted_by_user_id"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("token"),
    )
    op.create_index("ix_event_invitations_event_id", "event_invitations", ["event_id"])
    op.create_index("ix_event_invitations_token", "event_invitations", ["token"])

    _migrate_legacy_albums_to_events()


def _migrate_legacy_albums_to_events() -> None:
    """Álbuns raiz que funcionavam como evento viram registro em `events`."""
    conn = op.get_bind()
    roots = conn.execute(
        sa.text("""
            SELECT a.id FROM albums a
            WHERE a.parent_album_id IS NULL AND a.deleted_at IS NULL
            AND (
                a.accepts_enrollments = true
                OR a.allows_subalbums = true
                OR EXISTS (SELECT 1 FROM album_members m WHERE m.album_id = a.id)
                OR EXISTS (SELECT 1 FROM album_enrollments e WHERE e.album_id = a.id)
                OR EXISTS (SELECT 1 FROM album_invitations i WHERE i.album_id = a.id)
                OR EXISTS (
                    SELECT 1 FROM albums c
                    WHERE c.parent_album_id = a.id AND c.deleted_at IS NULL
                )
            )
        """)
    ).fetchall()

    for (root_id,) in roots:
        row = conn.execute(
            sa.text("""
                SELECT photographer_id, name, date, status, location, cover_image,
                       category, category_slug, price_per_photo, allow_free_download,
                       allow_progressive_discount, accepts_enrollments, visible_in_public_list
                FROM albums WHERE id = :id
            """),
            {"id": root_id},
        ).one()
        event_id = uuid.uuid4()
        mapping = dict(row._mapping)
        conn.execute(
            sa.text("""
                INSERT INTO events (
                    id, organizer_id, name, start_date, status, location, cover_image,
                    category, category_slug, price_per_photo, allow_free_download,
                    allow_progressive_discount, accepts_enrollments, visible_in_public_list
                ) VALUES (
                    :id, :organizer_id, :name, :start_date, :status, :location, :cover_image,
                    :category, :category_slug, :price_per_photo, :allow_free_download,
                    :allow_progressive_discount, :accepts_enrollments, :visible_in_public_list
                )
            """),
            {
                "id": event_id,
                "organizer_id": mapping["photographer_id"],
                "name": mapping["name"],
                "start_date": mapping["date"],
                "status": mapping["status"],
                "location": mapping["location"],
                "cover_image": mapping["cover_image"],
                "category": mapping["category"],
                "category_slug": mapping["category_slug"],
                "price_per_photo": mapping["price_per_photo"],
                "allow_free_download": mapping["allow_free_download"],
                "allow_progressive_discount": mapping["allow_progressive_discount"],
                "accepts_enrollments": mapping["accepts_enrollments"],
                "visible_in_public_list": mapping["visible_in_public_list"],
            },
        )

        conn.execute(
            sa.text("UPDATE albums SET event_id = :eid WHERE id = :id OR parent_album_id = :id"),
            {"eid": event_id, "id": root_id},
        )

        conn.execute(
            sa.text("""
                INSERT INTO event_members (id, event_id, user_id, invited_by, created_at)
                SELECT gen_random_uuid(), :eid, user_id, invited_by, created_at
                FROM album_members WHERE album_id = :aid
            """),
            {"eid": event_id, "aid": root_id},
        )
        conn.execute(
            sa.text("""
                INSERT INTO event_enrollments (id, event_id, user_id, status, reviewed_by, reviewed_at, created_at)
                SELECT gen_random_uuid(), :eid, user_id, status, reviewed_by, reviewed_at, created_at
                FROM album_enrollments WHERE album_id = :aid
            """),
            {"eid": event_id, "aid": root_id},
        )
        conn.execute(
            sa.text("""
                INSERT INTO event_invitations (
                    id, event_id, token, email, invited_by, expires_at, accepted_at, accepted_by_user_id, created_at
                )
                SELECT gen_random_uuid(), :eid, token, email, invited_by, expires_at, accepted_at, accepted_by_user_id, created_at
                FROM album_invitations WHERE album_id = :aid
            """),
            {"eid": event_id, "aid": root_id},
        )


def downgrade() -> None:
    op.drop_index("ix_event_invitations_token", table_name="event_invitations")
    op.drop_index("ix_event_invitations_event_id", table_name="event_invitations")
    op.drop_table("event_invitations")
    op.drop_index("ix_event_enrollments_user_id", table_name="event_enrollments")
    op.drop_index("ix_event_enrollments_event_id", table_name="event_enrollments")
    op.drop_table("event_enrollments")
    op.drop_index("ix_event_members_user_id", table_name="event_members")
    op.drop_index("ix_event_members_event_id", table_name="event_members")
    op.drop_table("event_members")
    op.drop_index("ix_albums_event_id", table_name="albums")
    op.drop_constraint("fk_albums_event_id_events", "albums", type_="foreignkey")
    op.drop_column("albums", "event_id")
    op.drop_index("ix_events_organizer_id", table_name="events")
    op.drop_table("events")
