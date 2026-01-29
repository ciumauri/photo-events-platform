"""add slug to users

Revision ID: e7f9a1b2c3d4
Revises: d6e8fa0b3c5d
Create Date: 2025-01-29

"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = "e7f9a1b2c3d4"
down_revision = "d6e8fa0b3c5d"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("users", sa.Column("slug", sa.String(), nullable=True))

    # Backfill: nick a partir do email; duplicatas recebem sufixo com parte do id
    conn = op.get_bind()
    conn.execute(sa.text("""
        WITH numbered AS (
            SELECT id,
                   LOWER(SPLIT_PART(email, '@', 1)) AS base_slug,
                   ROW_NUMBER() OVER (PARTITION BY LOWER(SPLIT_PART(email, '@', 1)) ORDER BY created_at) AS rn
            FROM users
        )
        UPDATE users u
        SET slug = CASE WHEN n.rn = 1 THEN n.base_slug ELSE n.base_slug || '-' || SUBSTRING(u.id::text FROM 1 FOR 8) END
        FROM numbered n
        WHERE u.id = n.id
    """))
    op.create_index(op.f("ix_users_slug"), "users", ["slug"], unique=True)


def downgrade() -> None:
    op.drop_index(op.f("ix_users_slug"), table_name="users")
    op.drop_column("users", "slug")
