from decimal import Decimal
from datetime import datetime, timezone

from sqlalchemy.orm import Session, joinedload
from sqlalchemy import select, func, or_, and_
from uuid import UUID

from app.models.album import Album, AlbumStatus, AlbumCategory
from app.models.photo import Photo
from app.models.user import User
from app.data.album_categories_data import resolve_slug_to_category_enum


def _use_sqlite() -> bool:
    import os

    return "sqlite" in (os.environ.get("DATABASE_URL") or "").lower()


def _photographer_slug(user) -> str | None:
    """Retorna o slug do fotógrafo (nick na URL); fallback para parte do email antes do @."""
    if not user:
        return None
    return user.slug if getattr(user, "slug", None) else (user.email.split("@")[0] if user.email else None)


_AGGREGATE_SLUG_TO_ENUM: dict[str, AlbumCategory] = {
    "casamento": AlbumCategory.CASAMENTO,
    "formatura": AlbumCategory.FORMATURA,
    "festas": AlbumCategory.FESTA,
    "festival": AlbumCategory.FESTIVAL,
    "corporativo": AlbumCategory.CORPORATIVO,
    "futebol": AlbumCategory.FUTEBOL,
    "corrida": AlbumCategory.CORRIDA,
    "crossfit": AlbumCategory.CROSSFIT,
    "academia": AlbumCategory.ACADEMIA,
}


def _category_slug_clause(slug: str):
    key = (slug or "").strip()
    if not key:
        return None
    if key in _AGGREGATE_SLUG_TO_ENUM:
        return Album.category == _AGGREGATE_SLUG_TO_ENUM[key]
    try:
        cat_enum, canonical = resolve_slug_to_category_enum(key)
        return or_(
            Album.category_slug == key,
            Album.category_slug == canonical,
            Album.category == cat_enum,
        )
    except ValueError:
        return Album.category_slug == key


def _month_bounds(date_month: str) -> tuple[datetime, datetime] | None:
    parts = (date_month or "").strip().split("-")
    if len(parts) != 2:
        return None
    try:
        year, month = int(parts[0]), int(parts[1])
        if month < 1 or month > 12:
            return None
        start = datetime(year, month, 1, tzinfo=timezone.utc)
        if month == 12:
            end = datetime(year + 1, 1, 1, tzinfo=timezone.utc)
        else:
            end = datetime(year, month + 1, 1, tzinfo=timezone.utc)
        return start, end
    except ValueError:
        return None


class AlbumRepository:
    def __init__(self, db: Session):
        self.db = db

    def _not_deleted(self, q):
        """Filtro para ignorar álbuns com exclusão lógica."""
        return q.where(Album.deleted_at.is_(None))

    def get_by_id(self, album_id: UUID) -> Album | None:
        stmt = (
            select(Album)
            .options(joinedload(Album.photographer))
            .where(Album.id == album_id)
        )
        stmt = self._not_deleted(stmt)
        return self.db.scalar(stmt)

    def get_all(self, skip: int = 0, limit: int = 100, root_only: bool = False) -> list[Album]:
        stmt = select(Album).options(joinedload(Album.photographer))
        stmt = self._not_deleted(stmt)
        if root_only:
            stmt = stmt.where(Album.parent_album_id.is_(None))
        stmt = stmt.offset(skip).limit(limit)
        return list(self.db.scalars(stmt).all())

    def _public_root_base(self):
        stmt = (
            select(Album)
            .options(joinedload(Album.photographer))
            .where(Album.parent_album_id.is_(None))
            .where(Album.status == AlbumStatus.PUBLISHED)
            .where(Album.visible_in_public_list.is_(True))
        )
        return self._not_deleted(stmt)

    def _apply_public_album_filters(
        self,
        stmt,
        *,
        search: str | None = None,
        category_slugs: list[str] | None = None,
        location: str | None = None,
        date_month: str | None = None,
    ):
        if search and search.strip():
            term = f"%{search.strip()}%"
            stmt = stmt.where(or_(Album.name.ilike(term), Album.location.ilike(term)))
        if location and location.strip():
            stmt = stmt.where(Album.location == location.strip())
        if date_month and date_month.strip():
            bounds = _month_bounds(date_month.strip())
            if bounds:
                start, end = bounds
                stmt = stmt.where(Album.date >= start, Album.date < end)
        if category_slugs:
            clauses = [_category_slug_clause(s) for s in category_slugs if s and s.strip()]
            clauses = [c for c in clauses if c is not None]
            if clauses:
                stmt = stmt.where(or_(*clauses))
        return stmt

    def count_public_root_albums(
        self,
        *,
        search: str | None = None,
        category_slugs: list[str] | None = None,
        location: str | None = None,
        date_month: str | None = None,
    ) -> int:
        base = select(func.count()).select_from(Album).where(Album.deleted_at.is_(None))
        base = base.where(Album.parent_album_id.is_(None))
        base = base.where(Album.status == AlbumStatus.PUBLISHED)
        base = base.where(Album.visible_in_public_list.is_(True))
        if search and search.strip():
            term = f"%{search.strip()}%"
            base = base.where(or_(Album.name.ilike(term), Album.location.ilike(term)))
        if location and location.strip():
            base = base.where(Album.location == location.strip())
        if date_month and date_month.strip():
            bounds = _month_bounds(date_month.strip())
            if bounds:
                start, end = bounds
                base = base.where(Album.date >= start, Album.date < end)
        if category_slugs:
            clauses = [_category_slug_clause(s) for s in category_slugs if s and s.strip()]
            clauses = [c for c in clauses if c is not None]
            if clauses:
                base = base.where(or_(*clauses))
        return int(self.db.scalar(base) or 0)

    def list_public_root_albums(
        self,
        *,
        skip: int = 0,
        limit: int = 24,
        search: str | None = None,
        category_slugs: list[str] | None = None,
        location: str | None = None,
        date_month: str | None = None,
    ) -> list[Album]:
        stmt = self._public_root_base()
        stmt = self._apply_public_album_filters(
            stmt,
            search=search,
            category_slugs=category_slugs,
            location=location,
            date_month=date_month,
        )
        stmt = stmt.order_by(func.lower(Album.name).asc()).offset(skip).limit(limit)
        return list(self.db.scalars(stmt).all())

    def public_root_album_facets(self) -> dict[str, list[str]]:
        filters = [
            Album.deleted_at.is_(None),
            Album.parent_album_id.is_(None),
            Album.status == AlbumStatus.PUBLISHED,
            Album.visible_in_public_list.is_(True),
        ]

        location_rows = self.db.scalars(
            select(Album.location)
            .where(*filters)
            .where(Album.location.isnot(None))
            .where(func.trim(Album.location) != "")
            .distinct()
        ).all()
        locations = sorted({loc.strip() for loc in location_rows if loc and loc.strip()}, key=str.lower)

        month_expr = (
            func.strftime("%Y-%m", Album.date)
            if _use_sqlite()
            else func.to_char(Album.date, "YYYY-MM")
        )
        month_rows = self.db.scalars(
            select(month_expr).where(*filters).where(Album.date.isnot(None)).distinct()
        ).all()
        months = sorted({m for m in month_rows if m}, reverse=True)

        slug_rows = self.db.execute(
            select(Album.category_slug, Album.category).where(*filters).distinct()
        ).all()
        enum_to_agg = {v: k for k, v in _AGGREGATE_SLUG_TO_ENUM.items()}
        slugs: set[str] = set()
        for category_slug, category in slug_rows:
            if category_slug:
                slugs.add(category_slug)
            elif category is not None and category in enum_to_agg:
                slugs.add(enum_to_agg[category])

        return {
            "locations": locations,
            "date_months": months,
            "category_slugs": sorted(slugs, key=str.lower),
        }

    def count_photos_by_album_ids(self, album_ids: list[UUID]) -> dict[UUID, int]:
        if not album_ids:
            return {}
        rows = self.db.execute(
            select(Photo.album_id, func.count(Photo.id))
            .where(Photo.album_id.in_(album_ids))
            .group_by(Photo.album_id)
        ).all()
        return {row[0]: int(row[1]) for row in rows}

    def count_direct_children_grouped(self, parent_ids: list[UUID]) -> dict[UUID, int]:
        if not parent_ids:
            return {}
        rows = self.db.execute(
            select(Album.parent_album_id, func.count(Album.id))
            .where(Album.parent_album_id.in_(parent_ids))
            .where(Album.deleted_at.is_(None))
            .group_by(Album.parent_album_id)
        ).all()
        return {row[0]: int(row[1]) for row in rows}

    def get_child_ids_grouped(self, parent_ids: list[UUID]) -> dict[UUID, list[UUID]]:
        if not parent_ids:
            return {}
        rows = self.db.execute(
            select(Album.parent_album_id, Album.id)
            .where(Album.parent_album_id.in_(parent_ids))
            .where(Album.deleted_at.is_(None))
            .order_by(func.lower(Album.name).asc())
        ).all()
        grouped: dict[UUID, list[UUID]] = {}
        for parent_id, child_id in rows:
            grouped.setdefault(parent_id, []).append(child_id)
        return grouped

    def get_first_thumbnail_paths_batch(self, album_ids: list[UUID]) -> dict[UUID, str]:
        if not album_ids:
            return {}
        has_public_asset = or_(
            and_(Photo.thumbnail_path.isnot(None), Photo.thumbnail_path != ""),
            and_(Photo.watermark_path.isnot(None), Photo.watermark_path != ""),
        )
        first_created = (
            select(Photo.album_id.label("album_id"), func.min(Photo.created_at).label("min_created"))
            .where(Photo.album_id.in_(album_ids))
            .where(has_public_asset)
            .group_by(Photo.album_id)
            .subquery()
        )
        rows = self.db.execute(
            select(Photo.album_id, Photo.thumbnail_path, Photo.watermark_path)
            .join(
                first_created,
                and_(
                    Photo.album_id == first_created.c.album_id,
                    Photo.created_at == first_created.c.min_created,
                ),
            )
            .where(has_public_asset)
        ).all()
        result: dict[UUID, str] = {}
        for album_id, thumbnail_path, watermark_path in rows:
            path = thumbnail_path or watermark_path
            if path:
                result[album_id] = path
        return result

    def get_public_root_albums(self, skip: int = 0, limit: int = 100) -> list[Album]:
        """Álbuns raiz na home: publicados e com exibição na lista pública ativa."""
        return self.list_public_root_albums(skip=skip, limit=limit)

    def get_by_photographer(self, photographer_id: UUID) -> list[Album]:
        stmt = (
            select(Album)
            .options(joinedload(Album.photographer))
            .where(Album.photographer_id == photographer_id)
        )
        stmt = self._not_deleted(stmt).order_by(func.lower(Album.name).asc())
        return list(self.db.scalars(stmt).all())

    def get_published_by_photographer(self, photographer_id: UUID) -> list[Album]:
        """Álbuns publicados raiz (sem pai) — subálbuns entram pela página do álbum pai."""
        stmt = (
            select(Album)
            .options(joinedload(Album.photographer))
            .where(Album.photographer_id == photographer_id)
            .where(Album.status == AlbumStatus.PUBLISHED)
            .where(Album.parent_album_id.is_(None))
            .where(Album.visible_in_public_list.is_(True))
        )
        stmt = self._not_deleted(stmt).order_by(func.lower(Album.name).asc())
        return list(self.db.scalars(stmt).all())

    def create(self, album: Album) -> Album:
        self.db.add(album)
        self.db.commit()
        self.db.refresh(album)
        return album

    def update(self, album: Album) -> Album:
        self.db.commit()
        self.db.refresh(album)
        return album

    def get_by_id_include_deleted(self, album_id: UUID) -> Album | None:
        """Obtém álbum por ID mesmo se estiver com deleted_at (para dono deletar)."""
        stmt = select(Album).options(joinedload(Album.photographer)).where(Album.id == album_id)
        return self.db.scalar(stmt)

    def soft_delete(self, album: Album) -> None:
        """Exclusão lógica: define deleted_at."""
        from datetime import datetime, timezone
        album.deleted_at = datetime.now(timezone.utc)
        self.db.add(album)
        self.db.commit()

    def get_child_ids(self, parent_id: UUID) -> list[UUID]:
        stmt = select(Album.id).where(Album.parent_album_id == parent_id)
        stmt = self._not_deleted(stmt)
        return list(self.db.scalars(stmt).all())

    def get_root_album_id(self, album_id: UUID) -> UUID:
        """Sobe na hierarquia até o álbum raiz (sem parent)."""
        current = self.get_by_id(album_id)
        if not current:
            return album_id
        while current.parent_album_id:
            parent = self.get_by_id(current.parent_album_id)
            if not parent:
                break
            current = parent
        return current.id

    def get_branch_album_ids(self, album_id: UUID) -> list[UUID]:
        """Álbum + todos os subálbuns (BFS), para busca facial e indexação."""
        from collections import deque

        ids: list[UUID] = []
        queue: deque[UUID] = deque([album_id])
        while queue:
            current_id = queue.popleft()
            ids.append(current_id)
            queue.extend(self.get_child_ids(current_id))
        return ids

    def get_children(
        self, parent_id: UUID, published_only: bool = False
    ) -> list[Album]:
        stmt = (
            select(Album)
            .options(joinedload(Album.photographer))
            .where(Album.parent_album_id == parent_id)
        )
        stmt = self._not_deleted(stmt)
        if published_only:
            stmt = stmt.where(Album.status == AlbumStatus.PUBLISHED)
        stmt = stmt.order_by(func.lower(Album.name).asc())
        return list(self.db.scalars(stmt).all())

    def count_direct_children(self, parent_id: UUID) -> int:
        stmt = (
            select(func.count())
            .select_from(Album)
            .where(Album.parent_album_id == parent_id)
        )
        stmt = self._not_deleted(stmt)
        return self.db.scalar(stmt) or 0

    def soft_delete_branch(self, album: Album) -> None:
        """Soft delete do álbum e de todos os descendentes (BFS)."""
        from collections import deque
        from datetime import datetime, timezone

        now = datetime.now(timezone.utc)
        to_delete: list[UUID] = []
        queue: deque[UUID] = deque([album.id])

        while queue:
            current_id = queue.popleft()
            to_delete.append(current_id)
            queue.extend(self.get_child_ids(current_id))

        for album_id in to_delete:
            row = self.db.get(Album, album_id)
            if row is not None and row.deleted_at is None:
                row.deleted_at = now
                self.db.add(row)
        self.db.commit()

    def admin_list_albums(
        self,
        *,
        skip: int = 0,
        limit: int = 50,
        search: str | None = None,
        photographer_id: UUID | None = None,
    ) -> tuple[list[Album], int]:
        """Lista álbuns não apagados para o painel admin (nome ou email do fotógrafo)."""
        filters = [Album.deleted_at.is_(None)]
        if photographer_id is not None:
            filters.append(Album.photographer_id == photographer_id)
        if search and search.strip():
            term = f"%{search.strip()}%"
            filters.append(or_(Album.name.ilike(term), User.email.ilike(term)))

        base_join = Album.photographer_id == User.id
        count_stmt = (
            select(func.count(Album.id))
            .select_from(Album)
            .join(User, base_join)
            .where(and_(*filters))
        )
        total = self.db.scalar(count_stmt) or 0

        stmt = (
            select(Album)
            .options(joinedload(Album.photographer))
            .join(User, base_join)
            .where(and_(*filters))
            .order_by(Album.date.desc())
            .offset(skip)
            .limit(limit)
        )
        rows = list(self.db.scalars(stmt).all())
        return rows, int(total)

    def get_first_photo_thumbnail_path(self, album_id: UUID) -> str | None:
        """Retorna o thumbnail_path (ou watermark_path) da primeira foto com ficheiro público, por created_at."""
        has_public_asset = or_(
            and_(Photo.thumbnail_path.isnot(None), Photo.thumbnail_path != ""),
            and_(Photo.watermark_path.isnot(None), Photo.watermark_path != ""),
        )
        stmt = (
            select(Photo.thumbnail_path, Photo.watermark_path)
            .where(Photo.album_id == album_id)
            .where(has_public_asset)
            .order_by(Photo.created_at.asc())
            .limit(1)
        )
        row = self.db.execute(stmt).first()
        if not row:
            return None
        thumbnail_path, watermark_path = row
        return thumbnail_path or watermark_path


_MAX_ANCESTOR_WALK = 24


def album_chain_has_allow_free_download(db: Session, album: Album) -> bool:
    """True se este álbum ou algum pai tiver o interruptor `allow_free_download` (subpastas)."""
    repo = AlbumRepository(db)
    current: Album | None = album
    for _ in range(_MAX_ANCESTOR_WALK):
        if current is None:
            return False
        if bool(current.allow_free_download):
            return True
        pid = getattr(current, "parent_album_id", None)
        if pid is None:
            return False
        current = repo.get_by_id(pid)
    return False


def album_effective_public_original_download(db: Session, album: Album) -> bool:
    """
    True se visitante pode descarregar o original sem compra: interruptor liberado ou
    preço 0 neste álbum ou em algum pai (ex.: política só definida no álbum raiz).
    """
    repo = AlbumRepository(db)
    current: Album | None = album
    for _ in range(_MAX_ANCESTOR_WALK):
        if current is None:
            return False
        if bool(current.allow_free_download):
            return True
        if current.price_per_photo is not None and Decimal(str(current.price_per_photo)) == Decimal("0.00"):
            return True
        pid = getattr(current, "parent_album_id", None)
        if pid is None:
            return False
        current = repo.get_by_id(pid)
    return False
