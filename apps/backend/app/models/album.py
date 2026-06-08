from sqlalchemy import Column, String, DateTime, ForeignKey, Numeric, Boolean
from sqlalchemy.dialects.postgresql import UUID as PG_UUID, ENUM as PG_ENUM
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
import uuid
import enum
import os

from app.core.database import Base
from app.core.db_compat import CompatUUID


def _use_sqlite():
    return "sqlite" in (os.environ.get("DATABASE_URL") or "").lower()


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

    id = Column(
        PG_UUID(as_uuid=True) if not _use_sqlite() else CompatUUID(),
        primary_key=True,
        default=uuid.uuid4,
    )
    photographer_id = Column(
        PG_UUID(as_uuid=True) if not _use_sqlite() else CompatUUID(),
        ForeignKey("users.id"),
        nullable=False,
    )
    name = Column(String, nullable=False)
    date = Column(DateTime(timezone=True), nullable=False)
    status = Column(
        PG_ENUM("DRAFT", "PUBLISHED", "ARCHIVED", name="eventstatus", create_type=False) if not _use_sqlite() else String(20),
        nullable=False,
        default=AlbumStatus.DRAFT,
    )
    location = Column(String, nullable=True)
    cover_image = Column(String, nullable=True)  # URL da imagem de capa
    category = Column(
        PG_ENUM(
            "CASAMENTO", "FORMATURA", "FESTA", "FESTIVAL", "CORPORATIVO",
            "FUTEBOL", "CORRIDA", "CROSSFIT", "ACADEMIA", "OUTRO",
            name="eventcategory", create_type=False,
        ) if not _use_sqlite() else String(30),
        nullable=True,
    )
    # Slug da opção em GET /api/albums/categories (ex.: mountain-bike); enum `category` é o agrupamento.
    category_slug = Column(String(128), nullable=True)
    price_per_photo = Column(Numeric(10, 2), nullable=True)  # Preço por foto em reais
    allow_free_download = Column(Boolean, nullable=False, default=False)  # Permite download gratuito das fotos
    allow_progressive_discount = Column(Boolean, nullable=False, default=False)  # >=2 5%, >=5 10%, >=10 20%
    allows_subalbums = Column(Boolean, nullable=False, default=False)  # Álbum-pasta: pode ter subálbuns (ex.: por data)
    # Listagem pública (home / álbuns do fotógrafo): só aparece se True; novos álbuns começam ocultos.
    visible_in_public_list = Column(Boolean, nullable=False, default=False)
    accepts_enrollments = Column(Boolean, nullable=False, default=False)
    event_id = Column(
        PG_UUID(as_uuid=True) if not _use_sqlite() else CompatUUID(),
        ForeignKey("events.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    parent_album_id = Column(
        PG_UUID(as_uuid=True) if not _use_sqlite() else CompatUUID(),
        ForeignKey("albums.id", ondelete="RESTRICT"),
        nullable=True,
    )
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    deleted_at = Column(DateTime(timezone=True), nullable=True)  # Exclusão lógica (soft delete)

    # Relationships
    event = relationship("Event", back_populates="albums", foreign_keys=[event_id])
    photographer = relationship("User", backref="albums")
    photos = relationship("Photo", back_populates="album", cascade="all, delete-orphan")
    parent_album = relationship(
        "Album",
        remote_side=[id],
        foreign_keys=[parent_album_id],
        back_populates="subalbums",
    )
    subalbums = relationship(
        "Album",
        foreign_keys=[parent_album_id],
        back_populates="parent_album",
    )
    members = relationship("AlbumMember", back_populates="album", cascade="all, delete-orphan")
    invitations = relationship("AlbumInvitation", back_populates="album", cascade="all, delete-orphan")
    enrollments = relationship("AlbumEnrollment", back_populates="album", cascade="all, delete-orphan")
