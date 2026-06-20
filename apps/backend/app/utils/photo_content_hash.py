"""Hash de conteúdo bruto para impedir reenvio da mesma foto no álbum."""

from __future__ import annotations

import hashlib


def compute_photo_content_hash(file_content: bytes) -> str:
    """SHA-256 hex do ficheiro tal como recebido no upload."""
    return hashlib.sha256(file_content).hexdigest()
