from sqlalchemy import Column, String, DateTime, ForeignKey, Numeric, Boolean
from sqlalchemy.dialects.postgresql import UUID, BYTEA
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
import uuid

from app.core.database import Base


class Photo(Base):
    __tablename__ = "photos"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    album_id = Column(UUID(as_uuid=True), ForeignKey("albums.id"), nullable=False)
    original_path = Column(String, nullable=False)  # PRIVATE - nunca público
    watermark_path = Column(String, nullable=False)  # PUBLIC - com watermark pesado (preview)
    thumbnail_path = Column(String, nullable=True)  # PUBLIC - miniatura degradada com watermark leve
    face_embedding = Column(BYTEA, nullable=True)  # Vector para reconhecimento facial
    treat_with_ai = Column(Boolean, default=False, nullable=False)  # Se deve processar com IA (Hugging Face/Pillow)
    ai_processed = Column(Boolean, default=False, nullable=True)  # Marcado após processar com IA com sucesso
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    # Relationships
    album = relationship("Album", back_populates="photos")
    order_items = relationship("OrderItem", back_populates="photo")
