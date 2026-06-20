#!/usr/bin/env python3
"""
Re-enfileira fotos presas em pending/processing/failed para o worker Celery processar.

Uso no servidor (com .env e venv):

  cd /opt/repositories/photo-events-platform/apps/backend

  # Simular
  python scripts/requeue_pending_photos.py --album-id 3263db7f-7671-4e04-a599-ed1bb02afebb

  # Executar (requer CELERY_BROKER_URL e worker ativo)
  python scripts/requeue_pending_photos.py --album-id 3263db7f-7671-4e04-a599-ed1bb02afebb --execute

  # Reindexar embeddings faciais (todas as faces, inclusive fotos já indexadas)
  python scripts/requeue_pending_photos.py --album-id 3263db7f-7671-4e04-a599-ed1bb02afebb --execute --force-embeddings
"""

from __future__ import annotations

import argparse
import logging
import sys
from pathlib import Path
from uuid import UUID

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.core.config import settings
from app.core.database import SessionLocal
from app.models.photo import PhotoProcessingStatus
from app.repositories.album_repository import AlbumRepository
from app.repositories.photo_repository import PhotoRepository
from app.services.photo_service import PhotoService

logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
logger = logging.getLogger(__name__)


def _dry_run_counts(album_id: UUID) -> dict:
    db = SessionLocal()
    try:
        photos = PhotoRepository(db).get_by_album(album_id)
        requeued_full = requeued_watermark = requeued_embedding = skipped = 0
        for photo in photos:
            status = getattr(photo, "processing_status", None) or PhotoProcessingStatus.READY.value
            if status == PhotoProcessingStatus.READY.value and photo.watermark_path:
                if photo.original_path and photo.face_embedding is None:
                    requeued_embedding += 1
                else:
                    skipped += 1
            elif photo.staging_path:
                requeued_full += 1
            elif photo.original_path and not photo.watermark_path:
                requeued_watermark += 1
            else:
                skipped += 1
        return {
            "requeued_full": requeued_full,
            "requeued_watermark": requeued_watermark,
            "requeued_embedding": requeued_embedding,
            "skipped": skipped,
            "total": len(photos),
        }
    finally:
        db.close()


def main() -> None:
    parser = argparse.ArgumentParser(description="Re-enfileira fotos presas no Celery")
    parser.add_argument("--album-id", required=True, help="UUID do álbum")
    parser.add_argument(
        "--execute",
        action="store_true",
        help="Enfileirar de verdade (sem isto, só mostra contagens)",
    )
    parser.add_argument(
        "--force-embeddings",
        action="store_true",
        help="Re-enfileira embeddings faciais mesmo quando já existem (reindexação)",
    )
    args = parser.parse_args()

    album_id = UUID(args.album_id)
    db = SessionLocal()
    try:
        album = AlbumRepository(db).get_by_id(album_id)
        if not album:
            raise SystemExit(f"Álbum não encontrado: {album_id}")
        logger.info("Álbum: %s (%s)", album.name, album.id)
    finally:
        db.close()

    if not args.execute:
        counts = _dry_run_counts(album_id)
        logger.info(
            "DRY-RUN: total=%s requeue_fase1=%s requeue_fase2=%s requeue_embedding=%s skipped=%s",
            counts["total"],
            counts["requeued_full"],
            counts["requeued_watermark"],
            counts["requeued_embedding"],
            counts["skipped"],
        )
        raise SystemExit(0)

    if not settings.celery_configured:
        raise SystemExit("CELERY_BROKER_URL não configurado — worker indisponível")

    db = SessionLocal()
    try:
        result = PhotoService(db).requeue_stuck_photos_for_album(
            album_id, force_embeddings=args.force_embeddings
        )
    finally:
        db.close()

    logger.info(
        "Concluído: total=%s requeue_fase1=%s requeue_fase2=%s requeue_embedding=%s skipped=%s",
        result["total"],
        result["requeued_full"],
        result["requeued_watermark"],
        result.get("requeued_embedding", 0),
        result["skipped"],
    )


if __name__ == "__main__":
    main()
