from sqlalchemy import Column, String, DateTime, ForeignKey, Numeric, Boolean, Text
from sqlalchemy.dialects.postgresql import UUID as PG_UUID, ENUM as PG_ENUM
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
import uuid
import os

from app.core.database import Base
from app.core.db_compat import CompatUUID
from app.models.album import AlbumStatus, AlbumCategory


def _use_sqlite():
    return "sqlite" in (os.environ.get("DATABASE_URL") or "").lower()


class Event(Base):
    """Evento comercial/operacional: container de álbuns e pastas."""

    __tablename__ = "events"

    id = Column(
        PG_UUID(as_uuid=True) if not _use_sqlite() else CompatUUID(),
        primary_key=True,
        default=uuid.uuid4,
    )
    organizer_id = Column(
        PG_UUID(as_uuid=True) if not _use_sqlite() else CompatUUID(),
        ForeignKey("users.id"),
        nullable=False,
        index=True,
    )
    name = Column(String, nullable=False)
    description = Column(Text, nullable=True)
    start_date = Column(DateTime(timezone=True), nullable=False)
    end_date = Column(DateTime(timezone=True), nullable=True)
    status = Column(
        PG_ENUM("DRAFT", "PUBLISHED", "ARCHIVED", name="eventstatus", create_type=False)
        if not _use_sqlite()
        else String(20),
        nullable=False,
        default=AlbumStatus.DRAFT,
    )
    location = Column(String, nullable=True)
    cover_image = Column(String, nullable=True)
    category = Column(
        PG_ENUM(
            "CASAMENTO", "FORMATURA", "FESTA", "FESTIVAL", "CORPORATIVO",
            "FUTEBOL", "CORRIDA", "CROSSFIT", "ACADEMIA", "OUTRO",
            name="eventcategory", create_type=False,
        )
        if not _use_sqlite()
        else String(30),
        nullable=True,
    )
    category_slug = Column(String(128), nullable=True)
    price_per_photo = Column(Numeric(10, 2), nullable=True)
    allow_free_download = Column(Boolean, nullable=False, default=False)
    allow_progressive_discount = Column(Boolean, nullable=False, default=False)
    accepts_enrollments = Column(Boolean, nullable=False, default=False)
    visible_in_public_list = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    deleted_at = Column(DateTime(timezone=True), nullable=True)

    organizer = relationship("User", backref="organized_events")
    albums = relationship("Album", back_populates="event", foreign_keys="Album.event_id")
    members = relationship("EventMember", back_populates="event", cascade="all, delete-orphan")
    invitations = relationship("EventInvitation", back_populates="event", cascade="all, delete-orphan")
    enrollments = relationship("EventEnrollment", back_populates="event", cascade="all, delete-orphan")
