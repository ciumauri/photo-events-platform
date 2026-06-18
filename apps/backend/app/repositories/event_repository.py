from uuid import UUID

from sqlalchemy import select, func, or_, and_
from sqlalchemy.orm import Session, joinedload

from app.models.event import Event
from app.models.album import Album, AlbumStatus, AlbumCategory
from app.repositories.album_repository import _AGGREGATE_SLUG_TO_ENUM, _month_bounds
from app.data.album_categories_data import resolve_slug_to_category_enum


def _aggregate_album_pricing_rows(rows: list) -> dict:
    """Agrega preço dos álbuns raiz de um evento."""
    if not rows:
        return {
            "has_albums": False,
            "price_per_photo": None,
            "price_per_photo_max": None,
            "allow_free_download": False,
            "allow_progressive_discount": False,
        }

    all_free = all(bool(getattr(r, "allow_free_download", False)) for r in rows)
    progressive = any(bool(getattr(r, "allow_progressive_discount", False)) for r in rows)
    if all_free:
        return {
            "has_albums": True,
            "price_per_photo": None,
            "price_per_photo_max": None,
            "allow_free_download": True,
            "allow_progressive_discount": progressive,
        }

    from decimal import Decimal

    paid: list[Decimal] = []
    for r in rows:
        if getattr(r, "allow_free_download", False):
            continue
        raw = getattr(r, "price_per_photo", None)
        if raw is not None:
            paid.append(Decimal(str(raw)))

    if not paid:
        return {
            "has_albums": True,
            "price_per_photo": None,
            "price_per_photo_max": None,
            "allow_free_download": False,
            "allow_progressive_discount": progressive,
        }

    min_p = min(paid)
    max_p = max(paid)
    return {
        "has_albums": True,
        "price_per_photo": min_p,
        "price_per_photo_max": max_p if max_p != min_p else None,
        "allow_free_download": False,
        "allow_progressive_discount": progressive,
    }


def _event_category_clause(slug: str):
    key = (slug or "").strip()
    if not key:
        return None
    if key in _AGGREGATE_SLUG_TO_ENUM:
        return Event.category == _AGGREGATE_SLUG_TO_ENUM[key]
    try:
        cat_enum, canonical = resolve_slug_to_category_enum(key)
        return or_(
            Event.category_slug == key,
            Event.category_slug == canonical,
            Event.category == cat_enum,
        )
    except ValueError:
        return Event.category_slug == key


class EventRepository:
    def __init__(self, db: Session):
        self.db = db

    def _not_deleted(self, q):
        return q.where(Event.deleted_at.is_(None))

    def get_by_id(self, event_id: UUID) -> Event | None:
        stmt = (
            select(Event)
            .options(joinedload(Event.organizer))
            .where(Event.id == event_id)
        )
        return self.db.scalar(self._not_deleted(stmt))

    def list_by_organizer(self, organizer_id: UUID) -> list[Event]:
        stmt = (
            select(Event)
            .options(joinedload(Event.organizer))
            .where(Event.organizer_id == organizer_id)
        )
        stmt = self._not_deleted(stmt).order_by(func.lower(Event.name).asc())
        return list(self.db.scalars(stmt).all())

    def list_available(
        self,
        skip: int = 0,
        limit: int = 50,
        *,
        search: str | None = None,
        category_slug: str | None = None,
        location: str | None = None,
        date_month: str | None = None,
        exclude_organizer_id: UUID | None = None,
    ) -> list[Event]:
        stmt = self._available_base(exclude_organizer_id=exclude_organizer_id)
        stmt = self._apply_available_filters(
            stmt,
            search=search,
            category_slug=category_slug,
            location=location,
            date_month=date_month,
        )
        stmt = stmt.order_by(func.lower(Event.name).asc()).offset(skip).limit(limit)
        return list(self.db.scalars(stmt).all())

    def count_available(
        self,
        *,
        search: str | None = None,
        category_slug: str | None = None,
        location: str | None = None,
        date_month: str | None = None,
        exclude_organizer_id: UUID | None = None,
    ) -> int:
        stmt = select(func.count()).select_from(Event).where(Event.deleted_at.is_(None))
        stmt = stmt.where(Event.status == AlbumStatus.PUBLISHED)
        stmt = stmt.where(Event.accepts_enrollments.is_(True))
        if exclude_organizer_id is not None:
            stmt = stmt.where(Event.organizer_id != exclude_organizer_id)
        if search and search.strip():
            term = f"%{search.strip()}%"
            stmt = stmt.where(
                or_(
                    Event.name.ilike(term),
                    Event.location.ilike(term),
                    Event.description.ilike(term),
                )
            )
        if location and location.strip():
            stmt = stmt.where(Event.location == location.strip())
        if date_month and date_month.strip():
            bounds = _month_bounds(date_month.strip())
            if bounds:
                start, end = bounds
                stmt = stmt.where(Event.start_date >= start, Event.start_date < end)
        if category_slug and category_slug.strip():
            clause = _event_category_clause(category_slug.strip())
            if clause is not None:
                stmt = stmt.where(clause)
        return int(self.db.scalar(stmt) or 0)

    def available_event_facets(self) -> dict[str, list[str]]:
        rows = list(self.db.scalars(self._available_base()).all())
        locations = sorted(
            {e.location.strip() for e in rows if e.location and e.location.strip()},
            key=lambda s: s.lower(),
        )
        months: set[str] = set()
        slugs: set[str] = set()
        enum_to_agg = {v: k for k, v in _AGGREGATE_SLUG_TO_ENUM.items()}
        for e in rows:
            if e.start_date:
                months.add(e.start_date.strftime("%Y-%m"))
            if e.category_slug:
                slugs.add(e.category_slug)
            elif e.category is not None and e.category in enum_to_agg:
                slugs.add(enum_to_agg[e.category])
        return {
            "locations": locations,
            "date_months": sorted(months, reverse=True),
            "category_slugs": sorted(slugs, key=lambda s: s.lower()),
        }

    def _available_base(self, exclude_organizer_id: UUID | None = None):
        stmt = (
            select(Event)
            .options(joinedload(Event.organizer))
            .where(Event.status == AlbumStatus.PUBLISHED)
            .where(Event.accepts_enrollments.is_(True))
        )
        if exclude_organizer_id is not None:
            stmt = stmt.where(Event.organizer_id != exclude_organizer_id)
        return self._not_deleted(stmt)

    def _apply_available_filters(
        self,
        stmt,
        *,
        search: str | None = None,
        category_slug: str | None = None,
        location: str | None = None,
        date_month: str | None = None,
    ):
        if search and search.strip():
            term = f"%{search.strip()}%"
            stmt = stmt.where(
                or_(
                    Event.name.ilike(term),
                    Event.location.ilike(term),
                    Event.description.ilike(term),
                )
            )
        if location and location.strip():
            stmt = stmt.where(Event.location == location.strip())
        if date_month and date_month.strip():
            bounds = _month_bounds(date_month.strip())
            if bounds:
                start, end = bounds
                stmt = stmt.where(Event.start_date >= start, Event.start_date < end)
        if category_slug and category_slug.strip():
            clause = _event_category_clause(category_slug.strip())
            if clause is not None:
                stmt = stmt.where(clause)
        return stmt

    def count_albums(self, event_id: UUID) -> int:
        stmt = (
            select(func.count())
            .select_from(Album)
            .where(Album.event_id == event_id)
            .where(Album.parent_album_id.is_(None))
            .where(Album.deleted_at.is_(None))
        )
        return self.db.scalar(stmt) or 0

    def list_albums(self, event_id: UUID) -> list[Album]:
        """Álbuns raiz do evento (parent NULL)."""
        stmt = (
            select(Album)
            .options(joinedload(Album.photographer))
            .where(Album.event_id == event_id)
            .where(Album.parent_album_id.is_(None))
            .where(Album.deleted_at.is_(None))
            .order_by(func.lower(Album.name).asc())
        )
        return list(self.db.scalars(stmt).all())

    def list_all_albums_in_event(self, event_id: UUID) -> list[Album]:
        """Álbuns e pastas do evento (ex.: São Gonçalo + dia 1)."""
        stmt = (
            select(Album)
            .options(joinedload(Album.photographer))
            .where(Album.event_id == event_id)
            .where(Album.deleted_at.is_(None))
            .order_by(func.lower(Album.name).asc())
        )
        return list(self.db.scalars(stmt).all())

    def aggregate_root_album_pricing_for_event(self, event_id: UUID) -> dict:
        rows = self.list_albums(event_id)
        return _aggregate_album_pricing_rows(rows)

    def aggregate_root_album_pricing_by_event_ids(self, event_ids: list[UUID]) -> dict[UUID, dict]:
        if not event_ids:
            return {}
        stmt = (
            select(Album)
            .where(Album.event_id.in_(event_ids))
            .where(Album.parent_album_id.is_(None))
            .where(Album.deleted_at.is_(None))
        )
        by_event: dict[UUID, list[Album]] = {}
        for album in self.db.scalars(stmt).all():
            by_event.setdefault(album.event_id, []).append(album)
        return {eid: _aggregate_album_pricing_rows(rows) for eid, rows in by_event.items()}

    def create(self, event: Event) -> Event:
        self.db.add(event)
        self.db.commit()
        self.db.refresh(event)
        return event

    def update(self, event: Event) -> Event:
        self.db.commit()
        self.db.refresh(event)
        return event

    def soft_delete(self, event: Event) -> None:
        from datetime import datetime, timezone

        event.deleted_at = datetime.now(timezone.utc)
        self.db.commit()
