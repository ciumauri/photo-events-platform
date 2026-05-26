#!/usr/bin/env python3
"""
Regera original (com EXIF aplicado), miniatura e marca d'água para todas as fotos de um álbum.

Uso no servidor (com .env do projeto e venv):

  cd /opt/repositories/photo-events-platform/apps/backend

  # Simular (não grava no R2)
  python scripts/regenerate_album_photos.py --album-id ed526066-2384-4891-b780-4dea5cdbfeaf

  # Executar de verdade
  python scripts/regenerate_album_photos.py --album-id ed526066-2384-4891-b780-4dea5cdbfeaf --execute

  # Pelo prefixo no bucket R2 (ex.: photos/Jogo_Semi_Final_-_Copa_Avigro/)
  python scripts/regenerate_album_photos.py --storage-prefix Jogo_Semi_Final_-_Copa_Avigro --execute

  # Testar só 5 fotos
  python scripts/regenerate_album_photos.py --album-id UUID --execute --limit 5
"""

from __future__ import annotations

import argparse
import logging
import re
import sys
from io import BytesIO
from pathlib import Path
from uuid import UUID

# apps/backend como raiz de imports
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.core.database import SessionLocal
from app.models.photo import PhotoProcessingStatus
from app.repositories.album_repository import AlbumRepository
from app.repositories.photo_repository import PhotoRepository
from app.services.image_orientation import normalize_image_bytes_exif
from app.services.photo_service import PhotoService

logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
logger = logging.getLogger(__name__)

FILENAME = "photo.jpg"


def _safe_album_name(name: str) -> str:
    return re.sub(r"[^a-zA-Z0-9_-]", "_", name).strip("_")


def _resolve_album_id(db, album_id: str | None, storage_prefix: str | None) -> UUID:
    repo = AlbumRepository(db)
    if album_id:
        aid = UUID(album_id)
        album = repo.get_by_id(aid)
        if not album:
            raise SystemExit(f"Álbum não encontrado: {aid}")
        return aid

    if not storage_prefix:
        raise SystemExit("Informe --album-id ou --storage-prefix")

    prefix = storage_prefix.strip().strip("/")
    if prefix.startswith("photos/"):
        prefix = prefix[len("photos/") :]

    matches = [a for a in repo.get_all(skip=0, limit=10_000) if _safe_album_name(a.name) == prefix]
    if len(matches) == 1:
        album = matches[0]
        logger.info("Álbum encontrado: %s (%s)", album.name, album.id)
        return album.id
    if len(matches) > 1:
        photo_repo = PhotoRepository(db)
        best = max(matches, key=lambda a: len(photo_repo.get_by_album(a.id)))
        logger.warning(
            "%s álbuns com o mesmo nome; usando o que tem mais fotos: %s (%s)",
            len(matches),
            best.name,
            best.id,
        )
        return best.id

    raise SystemExit(
        f"Nenhum álbum com prefixo R2 'photos/{prefix}/'. "
        "Use --album-id se souber o UUID (ex. da URL /album/UUID)."
    )


def _download_source(storage, photo) -> bytes | None:
    for path in (photo.original_path, photo.watermark_path, photo.thumbnail_path):
        if not path:
            continue
        try:
            return storage.download_file(path)
        except FileNotFoundError:
            logger.warning("Ficheiro em falta: %s (foto %s)", path, photo.id)
        except Exception as e:
            logger.warning("Erro ao baixar %s: %s", path, e)
    return None


def regenerate_album(
    album_id: UUID,
    *,
    execute: bool,
    limit: int | None,
    skip_face: bool,
) -> int:
    db = SessionLocal()
    try:
        album_repo = AlbumRepository(db)
        album = album_repo.get_by_id(album_id)
        if not album:
            raise SystemExit(f"Álbum não encontrado: {album_id}")

        service = PhotoService(db)
        photos = PhotoRepository(db).get_by_album(album_id)
        if limit is not None:
            photos = photos[:limit]

        logger.info(
            "Álbum: %s | id=%s | prefixo R2: photos/%s/ | fotos=%s | modo=%s",
            album.name,
            album.id,
            _safe_album_name(album.name),
            len(photos),
            "EXECUTE" if execute else "DRY-RUN",
        )

        ok = failed = skipped = 0
        for i, photo in enumerate(photos, 1):
            st = getattr(photo, "processing_status", None)
            if st and st not in (
                PhotoProcessingStatus.READY.value,
                PhotoProcessingStatus.PROCESSING.value,
            ):
                logger.info("[%s/%s] %s — ignorada (status=%s)", i, len(photos), photo.id, st)
                skipped += 1
                continue

            if not photo.original_path and not photo.watermark_path and not photo.thumbnail_path:
                logger.warning("[%s/%s] %s — sem ficheiros no storage", i, len(photos), photo.id)
                skipped += 1
                continue

            if not execute:
                logger.info("[%s/%s] %s — seria reprocessada", i, len(photos), photo.id)
                ok += 1
                continue

            try:
                raw = _download_source(service.storage, photo)
                if not raw:
                    skipped += 1
                    continue

                normalized = normalize_image_bytes_exif(raw)
                old_paths = {
                    p
                    for p in (photo.original_path, photo.watermark_path, photo.thumbnail_path)
                    if p
                }

                thumb_bytes = service.thumbnail_service.generate_thumbnail(
                    normalized, max_size=480, quality=48
                )
                wm_bytes = service.watermark_service.apply_watermark(normalized)

                photo.original_path = service.storage.upload_photo(
                    album_id=album.id,
                    album_name=album.name,
                    photo_id=photo.id,
                    file_content=BytesIO(normalized),
                    filename=FILENAME,
                    is_watermark=False,
                )
                photo.thumbnail_path = service.storage.upload_photo(
                    album_id=album.id,
                    album_name=album.name,
                    photo_id=photo.id,
                    file_content=BytesIO(thumb_bytes),
                    filename=FILENAME,
                    is_watermark=False,
                    is_thumbnail=True,
                )
                photo.watermark_path = service.storage.upload_photo(
                    album_id=album.id,
                    album_name=album.name,
                    photo_id=photo.id,
                    file_content=BytesIO(wm_bytes),
                    filename=FILENAME,
                    is_watermark=True,
                )

                if not skip_face:
                    photo.face_embedding = service._face_embedding_from(normalized)

                photo.processing_status = PhotoProcessingStatus.READY.value
                photo.processing_error = None
                PhotoRepository(db).save(photo)

                new_paths = {photo.original_path, photo.watermark_path, photo.thumbnail_path}
                for old in old_paths - new_paths:
                    try:
                        service.storage.delete_photo(old)
                    except Exception as ex:
                        logger.warning("Não apagou objeto antigo %s: %s", old, ex)

                logger.info("[%s/%s] %s — ok", i, len(photos), photo.id)
                ok += 1
            except Exception as e:
                logger.exception("[%s/%s] %s — falhou: %s", i, len(photos), photo.id, e)
                failed += 1

        logger.info("Concluído: ok=%s skipped=%s failed=%s", ok, skipped, failed)
        return 1 if failed else 0
    finally:
        db.close()


def main() -> None:
    parser = argparse.ArgumentParser(description="Regera derivados (EXIF) de um álbum")
    parser.add_argument("--album-id", help="UUID do álbum (da URL /album/UUID)")
    parser.add_argument(
        "--storage-prefix",
        help="Prefixo no R2 sem 'photos/' (ex.: Jogo_Semi_Final_-_Copa_Avigro)",
    )
    parser.add_argument(
        "--execute",
        action="store_true",
        help="Gravar no R2 e BD (sem isto, só lista o que faria)",
    )
    parser.add_argument("--limit", type=int, default=None, help="Máximo de fotos a processar")
    parser.add_argument(
        "--skip-face",
        action="store_true",
        help="Não recalcular embeddings faciais (mais rápido)",
    )
    args = parser.parse_args()

    db = SessionLocal()
    try:
        album_id = _resolve_album_id(db, args.album_id, args.storage_prefix)
    finally:
        db.close()

    raise SystemExit(
        regenerate_album(
            album_id,
            execute=args.execute,
            limit=args.limit,
            skip_face=args.skip_face,
        )
    )


if __name__ == "__main__":
    main()
