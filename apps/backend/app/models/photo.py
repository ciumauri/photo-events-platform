import enum
import os
import uuid

from sqlalchemy import Column, String, DateTime, ForeignKey, Boolean, LargeBinary, Text
from sqlalchemy.dialects.postgresql import UUID as PG_UUID, BYTEA
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func

from app.core.database import Base
from app.core.db_compat import CompatUUID


def _use_sqlite():
    return "sqlite" in (os.environ.get("DATABASE_URL") or "").lower()


class PhotoProcessingStatus(str, enum.Enum):
    """Estado do pipeline de upload (fila Celery)."""

    PENDING = "pending"
    PROCESSING = "processing"
    READY = "ready"
    FAILED = "failed"


class Photo(Base):
    __tablename__ = "photos"

    id = Column(
        PG_UUID(as_uuid=True) if not _use_sqlite() else CompatUUID(),
        primary_key=True,
        default=uuid.uuid4,
    )
    album_id = Column(
        PG_UUID(as_uuid=True) if not _use_sqlite() else CompatUUID(),
        ForeignKey("albums.id"),
        nullable=False,
        index=True,
    )
    original_path = Column(String, nullable=True)  # PRIVATE — null enquanto pending na fila
    watermark_path = Column(String, nullable=True)  # PUBLIC — null enquanto pending
    thumbnail_path = Column(String, nullable=True)  # PUBLIC - miniatura degradada com watermark leve
    face_embedding = Column(BYTEA if not _use_sqlite() else LargeBinary(), nullable=True)  # Vector para reconhecimento facial
    treat_with_ai = Column(Boolean, default=False, nullable=False)  # Se deve processar com IA (Hugging Face/Pillow)
    ai_processed = Column(Boolean, default=False, nullable=True)  # Marcado após processar com IA com sucesso
    ai_style = Column(String(64), default="enhance", nullable=False)  # Estilo IA usado no upload (worker)
    processing_status = Column(
        String(32),
        default=PhotoProcessingStatus.READY.value,
        nullable=False,
    )
    staging_path = Column(String, nullable=True)  # S3: ficheiro bruto antes do worker finalizar
    processing_error = Column(Text, nullable=True)
    celery_task_id = Column(String(255), nullable=True)
    content_hash = Column(String(64), nullable=True, index=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    # Relationships
    album = relationship("Album", back_populates="photos")
    order_items = relationship("OrderItem", back_populates="photo")
