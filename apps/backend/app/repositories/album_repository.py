from decimal import Decimal
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import select, func, or_, and_
from uuid import UUID

from app.models.album import Album, AlbumStatus
from app.models.photo import Photo
from app.models.user import User


def _photographer_slug(user) -> str | None:
    """Retorna o slug do fotógrafo (nick na URL); fallback para parte do email antes do @."""
    if not user:
        return None
    return user.slug if getattr(user, "slug", None) else (user.email.split("@")[0] if user.email else None)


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

    def get_public_root_albums(self, skip: int = 0, limit: int = 100) -> list[Album]:
        """Álbuns raiz na home: publicados e com exibição na lista pública ativa."""
        stmt = (
            select(Album)
            .options(joinedload(Album.photographer))
            .where(Album.parent_album_id.is_(None))
            .where(Album.status == AlbumStatus.PUBLISHED)
            .where(Album.visible_in_public_list.is_(True))
        )
        stmt = self._not_deleted(stmt)
        stmt = stmt.offset(skip).limit(limit)
        return list(self.db.scalars(stmt).all())

    def get_by_photographer(self, photographer_id: UUID) -> list[Album]:
        stmt = (
            select(Album)
            .options(joinedload(Album.photographer))
            .where(Album.photographer_id == photographer_id)
        )
        stmt = self._not_deleted(stmt)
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
        stmt = self._not_deleted(stmt)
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
        stmt = stmt.order_by(Album.date.asc())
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
        """Soft delete do álbum e de todos os subálbuns diretos."""
        from datetime import datetime, timezone

        now = datetime.now(timezone.utc)
        for child in self.get_children(album.id, published_only=False):
            child.deleted_at = now
            self.db.add(child)
        album.deleted_at = now
        self.db.add(album)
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
