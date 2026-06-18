"""Activate albums and folders that already have photos

Revision ID: h8i9j0k1l2m3
Revises: g7h8i9j0k1l2
Create Date: 2026-06-16
"""
from typing import Sequence, Union

from alembic import op


revision: str = "h8i9j0k1l2m3"
down_revision: Union[str, None] = "g7h8i9j0k1l2"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Pastas com fotos → publicadas
    op.execute(
        """
        UPDATE albums
        SET status = 'PUBLISHED'
        WHERE deleted_at IS NULL
          AND parent_album_id IS NOT NULL
          AND status = 'DRAFT'
          AND id IN (SELECT DISTINCT album_id FROM photos)
        """
    )

    # Álbuns raiz com fotos directas → publicados e visíveis
    op.execute(
        """
        UPDATE albums
        SET status = 'PUBLISHED', visible_in_public_list = TRUE
        WHERE deleted_at IS NULL
          AND parent_album_id IS NULL
          AND status = 'DRAFT'
          AND id IN (SELECT DISTINCT album_id FROM photos)
        """
    )

    # Álbum raiz oculto mas com fotos só nas pastas
    op.execute(
        """
        UPDATE albums AS root
        SET status = 'PUBLISHED', visible_in_public_list = TRUE
        WHERE root.deleted_at IS NULL
          AND root.parent_album_id IS NULL
          AND root.status = 'DRAFT'
          AND EXISTS (
            SELECT 1
            FROM albums AS child
            INNER JOIN photos AS p ON p.album_id = child.id
            WHERE child.parent_album_id = root.id
              AND child.deleted_at IS NULL
          )
        """
    )

    # Raiz já publicada mas ainda oculta na listagem
    op.execute(
        """
        UPDATE albums
        SET visible_in_public_list = TRUE
        WHERE deleted_at IS NULL
          AND parent_album_id IS NULL
          AND status = 'PUBLISHED'
          AND visible_in_public_list = FALSE
          AND (
            id IN (SELECT DISTINCT album_id FROM photos)
            OR EXISTS (
              SELECT 1
              FROM albums AS child
              INNER JOIN photos AS p ON p.album_id = child.id
              WHERE child.parent_album_id = albums.id
                AND child.deleted_at IS NULL
            )
          )
        """
    )


def downgrade() -> None:
    pass
