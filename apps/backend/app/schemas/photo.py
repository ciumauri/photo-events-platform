from __future__ import annotations

from pydantic import BaseModel, ConfigDict, Field
from datetime import datetime
from uuid import UUID
from typing import Optional

from app.schemas.album import AlbumResponse


class PhotoResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    album_id: UUID
    original_path: Optional[str] = None
    watermark_path: Optional[str] = None
    thumbnail_path: Optional[str] = None
    watermark_url: Optional[str] = None  # URL para preview (com marca d'água pesada)
    thumbnail_url: Optional[str] = None  # URL para miniatura (degradada com watermark leve)
    ai_processed: Optional[bool] = False  # Se foi processada com IA
    processing_status: Optional[str] = "ready"
    processing_error: Optional[str] = None
    celery_task_id: Optional[str] = None
    created_at: datetime


class PhotoListResponse(BaseModel):
    """Listagem paginada de fotos de um álbum."""

    items: list[PhotoResponse]
    total: int
    page: int
    page_size: int
    has_more: bool


class RequeuePhotosResponse(BaseModel):
    """Resultado ao re-enfileirar fotos presas no pipeline Celery."""

    album_id: UUID
    requeued_full: int
    requeued_watermark: int
    requeued_embedding: int = 0
    healed: int = 0
    skipped: int
    total: int


class PhotoUploadResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    album_id: UUID
    watermark_url: Optional[str] = None  # URL pública para preview (após ready)
    thumbnail_url: Optional[str] = None
    ai_processed: Optional[bool] = False  # Se foi processada com IA
    created_at: datetime
    processing_status: str = "ready"
    celery_task_id: Optional[str] = None


class PurchasedPhotoItem(BaseModel):
    """Uma foto comprada pelo utilizador com metadados do álbum (Minhas Fotos)."""

    photo: PhotoResponse
    album: AlbumResponse


class DownloadZipBody(BaseModel):
    """Pedido de ZIP com várias fotos (mesmas regras que GET …/download por foto)."""

    photo_ids: list[UUID] = Field(..., min_length=1, max_length=100)


class ShareDownloadLinkBody(BaseModel):
    """Pedido de link partilhável (JWT) para descarregar originais sem login até expirar."""

    photo_ids: list[UUID] = Field(..., min_length=1)
    ttl_hours: Optional[int] = Field(
        default=None,
        description="Validade em horas (omite para usar o valor por defeito do servidor).",
    )


class ShareDownloadLinkResponse(BaseModel):
    token: str
    expires_at: datetime


class ShareDownloadManifestPhoto(BaseModel):
    """Uma foto no manifesto de partilha (URLs pré-assinadas para gravar na galeria)."""

    photo_id: UUID
    download_url: str


class ShareDownloadManifestResponse(BaseModel):
    photos: list[ShareDownloadManifestPhoto]
