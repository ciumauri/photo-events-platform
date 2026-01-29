from sqlalchemy import Column, String, DateTime, ForeignKey, Enum as SQLEnum, Numeric, Boolean
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
import uuid
import enum

from app.core.database import Base


class EventStatus(str, enum.Enum):
    DRAFT = "DRAFT"
    PUBLISHED = "PUBLISHED"
    ARCHIVED = "ARCHIVED"


class EventCategory(str, enum.Enum):
    CASAMENTO = "casamento"
    FORMATURA = "formatura"
    FESTA = "festa"
    CORPORATIVO = "corporativo"
    OUTRO = "outro"


class Event(Base):
    __tablename__ = "events"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    photographer_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    name = Column(String, nullable=False)
    date = Column(DateTime(timezone=True), nullable=False)
    status = Column(SQLEnum(EventStatus), nullable=False, default=EventStatus.DRAFT)
    location = Column(String, nullable=True)
    cover_image = Column(String, nullable=True)  # URL da imagem de capa
    category = Column(SQLEnum(EventCategory), nullable=True)
    price_per_photo = Column(Numeric(10, 2), nullable=True)  # Preço por foto em reais
    allow_free_download = Column(Boolean, nullable=False, default=False)  # Permite download gratuito das fotos
    allow_progressive_discount = Column(Boolean, nullable=False, default=False)  # >=2 5%, >=5 10%, >=10 20%
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    # Relationships
    photographer = relationship("User", backref="events")
    photos = relationship("Photo", back_populates="event", cascade="all, delete-orphan")
