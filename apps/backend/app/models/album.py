from sqlalchemy import Column, String, DateTime, ForeignKey, Numeric, Boolean
from sqlalchemy.dialects.postgresql import UUID, ENUM
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
import uuid
import enum

from app.core.database import Base


class AlbumStatus(str, enum.Enum):
    DRAFT = "DRAFT"
    PUBLISHED = "PUBLISHED"
    ARCHIVED = "ARCHIVED"


class AlbumCategory(str, enum.Enum):
    CASAMENTO = "CASAMENTO"
    FORMATURA = "FORMATURA"
    FESTA = "FESTA"
    FESTIVAL = "FESTIVAL"
    CORPORATIVO = "CORPORATIVO"
    FUTEBOL = "FUTEBOL"
    CORRIDA = "CORRIDA"
    CROSSFIT = "CROSSFIT"
    ACADEMIA = "ACADEMIA"
    OUTRO = "OUTRO"


# Usar enums existentes no banco (eventstatus, eventcategory) após rename events -> albums
class Album(Base):
    __tablename__ = "albums"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    photographer_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    name = Column(String, nullable=False)
    date = Column(DateTime(timezone=True), nullable=False)
    status = Column(ENUM("DRAFT", "PUBLISHED", "ARCHIVED", name="eventstatus", create_type=False), nullable=False, default=AlbumStatus.DRAFT)
    location = Column(String, nullable=True)
    cover_image = Column(String, nullable=True)  # URL da imagem de capa
    category = Column(
        ENUM(
            "CASAMENTO", "FORMATURA", "FESTA", "FESTIVAL", "CORPORATIVO",
            "FUTEBOL", "CORRIDA", "CROSSFIT", "ACADEMIA", "OUTRO",
            name="eventcategory", create_type=False
        ),
        nullable=True,
    )
    price_per_photo = Column(Numeric(10, 2), nullable=True)  # Preço por foto em reais
    allow_free_download = Column(Boolean, nullable=False, default=False)  # Permite download gratuito das fotos
    allow_progressive_discount = Column(Boolean, nullable=False, default=False)  # >=2 5%, >=5 10%, >=10 20%
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    # Relationships
    photographer = relationship("User", backref="albums")
    photos = relationship("Photo", back_populates="album", cascade="all, delete-orphan")
