from decimal import Decimal
from typing import NamedTuple

from sqlalchemy.orm import Session
from sqlalchemy import select, func
from uuid import UUID

from app.repositories.album_repository import AlbumRepository, album_chain_has_allow_free_download
from app.schemas.album import AlbumCreate, AlbumUpdate
from app.models.album import Album, AlbumCategory, AlbumStatus
from app.models.photo import Photo
from app.models.user import UserRole
from app.data.album_categories_data import resolve_slug_to_category_enum


MIN_PRICE_PER_PHOTO_BRL = Decimal("1.00")


class AlbumListExtras(NamedTuple):
    total_photos: int
    subalbum_count: int
    cover_path: str | None


class AlbumService:
    def __init__(self, db: Session):
        self.repository = AlbumRepository(db)
        self.db = db  # Guardar referência ao db para uso em _get_photo_count

    @staticmethod
    def normalize_album_pricing(*, allow_free_download: bool, price_per_photo: Decimal | None) -> Decimal:
        """
        Download gratuito → preço por foto 0 (não cobrar).
        Caso contrário → preço obrigatório, mínimo R$ 1,00.
        """
        if allow_free_download:
            return Decimal("0")
        if price_per_photo is None:
            raise ValueError(
                "Informe o preço por foto (mínimo R$ 1,00) ou ative «Download gratuito»."
            )
        if price_per_photo < MIN_PRICE_PER_PHOTO_BRL:
            raise ValueError(
                "O preço por foto deve ser no mínimo R$ 1,00 quando o download não é gratuito."
            )
        return price_per_photo

    def get_album(self, album_id: UUID) -> Album | None:
        """Obtém um álbum por ID"""
        return self.repository.get_by_id(album_id)

    def _get_photo_count(self, album_id: UUID) -> int:
        """Conta o número de fotos de um álbum"""
        stmt = select(func.count(Photo.id)).where(Photo.album_id == album_id)
        return self.db.scalar(stmt) or 0

    def get_effective_photo_count(self, album_id: UUID) -> int:
        """Fotos neste álbum + em subálbuns diretos (um nível)."""
        total = self._get_photo_count(album_id)
        for cid in self.repository.get_child_ids(album_id):
            total += self._get_photo_count(cid)
        return total

    def activate_on_photo_upload(self, album: Album) -> None:
        """Publica álbum/pasta automaticamente quando recebe fotos (não reativa arquivados)."""
        status = album.status.value if hasattr(album.status, "value") else str(album.status or "")
        if status == AlbumStatus.ARCHIVED.value:
            return

        changed = False
        if status != AlbumStatus.PUBLISHED.value:
            album.status = AlbumStatus.PUBLISHED
            changed = True
        if album.parent_album_id is None and not getattr(album, "visible_in_public_list", False):
            album.visible_in_public_list = True
            changed = True
        if changed:
            self.repository.update(album)

        parent_id = getattr(album, "parent_album_id", None)
        if parent_id is not None:
            parent = self.repository.get_by_id(parent_id)
            if parent:
                self.activate_on_photo_upload(parent)

    def get_resolved_cover_image(self, album: Album, storage) -> str | None:
        """
        URL da capa: primeira foto com thumbnail/watermark (pública se CDN configurado, senão presigned).
        Subálbuns: se o álbum não tiver fotos, tenta a primeira foto dos filhos (por data).
        Sem fotos: None (o frontend usa imagem estática genérica).
        """
        path = self.repository.get_first_photo_thumbnail_path(album.id)
        if path:
            url = storage.get_derivative_url(path, expiration=3600)
            if url:
                return url
        for child in self.repository.get_children(album.id, published_only=False):
            cpath = self.repository.get_first_photo_thumbnail_path(child.id)
            if cpath:
                url = storage.get_derivative_url(cpath, expiration=3600)
                if url:
                    return url
        return None

    def list_albums(self, skip: int = 0, limit: int = 100) -> list[Album]:
        """Lista álbuns raiz visíveis na home (publicados + switch de exibição)."""
        return self.repository.get_public_root_albums(skip=skip, limit=limit)

    def list_public_albums_page(
        self,
        *,
        skip: int = 0,
        limit: int = 24,
        search: str | None = None,
        category_slugs: list[str] | None = None,
        location: str | None = None,
        date_month: str | None = None,
    ) -> tuple[list[Album], int]:
        items = self.repository.list_public_root_albums(
            skip=skip,
            limit=limit,
            search=search,
            category_slugs=category_slugs,
            location=location,
            date_month=date_month,
        )
        total = self.repository.count_public_root_albums(
            search=search,
            category_slugs=category_slugs,
            location=location,
            date_month=date_month,
        )
        return items, total

    def public_album_facets(self) -> dict[str, list[str]]:
        return self.repository.public_root_album_facets()

    def prefetch_list_extras(self, albums: list[Album]) -> dict[UUID, AlbumListExtras]:
        if not albums:
            return {}
        album_ids = [a.id for a in albums]
        child_counts = self.repository.count_direct_children_grouped(album_ids)
        children_by_parent = self.repository.get_child_ids_grouped(album_ids)
        all_photo_album_ids = set(album_ids)
        for child_ids in children_by_parent.values():
            all_photo_album_ids.update(child_ids)
        photo_counts = self.repository.count_photos_by_album_ids(list(all_photo_album_ids))
        cover_paths = self.repository.get_first_thumbnail_paths_batch(list(all_photo_album_ids))

        extras: dict[UUID, AlbumListExtras] = {}
        for album in albums:
            total = photo_counts.get(album.id, 0)
            for child_id in children_by_parent.get(album.id, []):
                total += photo_counts.get(child_id, 0)
            cover_path = cover_paths.get(album.id)
            if not cover_path:
                for child_id in children_by_parent.get(album.id, []):
                    cover_path = cover_paths.get(child_id)
                    if cover_path:
                        break
            extras[album.id] = AlbumListExtras(
                total_photos=total,
                subalbum_count=child_counts.get(album.id, 0),
                cover_path=cover_path,
            )
        return extras

    def list_albums_by_photographer(self, photographer_id: UUID) -> list[Album]:
        """Lista apenas álbuns publicados raiz do fotógrafo (para página pública)."""
        return self.repository.get_published_by_photographer(photographer_id)

    def list_all_by_photographer(self, photographer_id: UUID) -> list[Album]:
        """Lista todos os álbuns do fotógrafo (qualquer status). Para dashboard."""
        return self.repository.get_by_photographer(photographer_id)

    def list_subalbums(self, parent_id: UUID, published_only: bool = False) -> list[Album]:
        return self.repository.get_children(parent_id, published_only=published_only)

    def create_album(self, album_data: AlbumCreate, photographer_id: UUID) -> Album:
        """Cria um novo álbum ou subálbum."""
        parent_id = album_data.parent_album_id
        allows_sub = bool(album_data.allows_subalbums) if parent_id is None else False

        if parent_id is not None:
            parent = self.repository.get_by_id(parent_id)
            if not parent:
                raise ValueError("Álbum pai não encontrado")
            if parent.photographer_id != photographer_id:
                raise ValueError("Álbum pai não pertence ao fotógrafo")
            if parent.parent_album_id is not None:
                raise ValueError("Só é permitido um nível de pastas (Álbum → Pasta)")
            if not getattr(parent, "allows_subalbums", False):
                parent.allows_subalbums = True
                self.repository.update(parent)
            allows_sub = False
            event_id = getattr(parent, "event_id", None)
            cat_enum = parent.category
            canonical_slug = parent.category_slug
            allow_free = bool(parent.allow_free_download)
            price_norm = parent.price_per_photo
            folder_status = parent.status
        else:
            event_id = album_data.event_id
            slug_raw = album_data.category_slug
            slug = (slug_raw or "").strip() if slug_raw else None
            if slug:
                cat_enum, canonical_slug = resolve_slug_to_category_enum(slug)
            else:
                if album_data.category is None:
                    raise ValueError("Envie category_slug (lista em GET /api/albums/categories) ou category.")
                if album_data.category == AlbumCategory.OUTRO:
                    raise ValueError("Use category_slug do catálogo; OUTRO não é permitido.")
                cat_enum = album_data.category
                canonical_slug = None

            allow_free = bool(album_data.allow_free_download or False)
            price_norm = self.normalize_album_pricing(
                allow_free_download=allow_free,
                price_per_photo=album_data.price_per_photo,
            )
            folder_status = album_data.status

        album = Album(
            photographer_id=photographer_id,
            event_id=event_id,
            name=album_data.name,
            date=album_data.date,
            status=folder_status,
            location=album_data.location or (parent.location if parent_id is not None else None),
            cover_image=None,
            category=cat_enum,
            category_slug=canonical_slug,
            price_per_photo=price_norm,
            allow_free_download=allow_free,
            allow_progressive_discount=(
                parent.allow_progressive_discount
                if parent_id is not None
                else (album_data.allow_progressive_discount or False)
            ),
            allows_subalbums=allows_sub,
            parent_album_id=parent_id,
            accepts_enrollments=bool(album_data.accepts_enrollments) if parent_id is None else False,
            visible_in_public_list=(
                False if parent_id is not None else bool(album_data.visible_in_public_list)
            ),
        )
        return self.repository.create(album)

    def update_album(self, album_id: UUID, album_data: AlbumUpdate, photographer_id: UUID) -> Album:
        """Atualiza um álbum"""
        album = self.repository.get_by_id(album_id)
        if not album:
            raise ValueError("Álbum não encontrado")

        if album.photographer_id != photographer_id:
            raise ValueError("Álbum não pertence ao fotógrafo")

        update_data = album_data.model_dump(exclude_unset=True)
        # Capa manual não é suportada: vem da primeira foto ou placeholder no cliente.
        update_data.pop("cover_image", None)
        if album.parent_album_id is not None:
            update_data.pop("allows_subalbums", None)
            update_data.pop("visible_in_public_list", None)
            update_data.pop("accepts_enrollments", None)
        if "allows_subalbums" in update_data and update_data["allows_subalbums"] is False:
            if self.repository.count_direct_children(album_id) > 0:
                raise ValueError(
                    "Não é possível desativar subálbuns enquanto existirem subálbuns. Exclua-os primeiro."
                )

        if "category_slug" in update_data:
            slug_raw = update_data.pop("category_slug")
            slug = (slug_raw or "").strip() if slug_raw else None
            if slug:
                cat_enum, canonical = resolve_slug_to_category_enum(slug)
                update_data["category"] = cat_enum
                update_data["category_slug"] = canonical
            else:
                update_data["category_slug"] = None
        elif "category" in update_data:
            update_data["category_slug"] = None

        if "allow_free_download" in update_data or "price_per_photo" in update_data:
            allow_free = bool(
                update_data["allow_free_download"]
                if "allow_free_download" in update_data
                else album.allow_free_download
            )
            merged_price = (
                update_data["price_per_photo"]
                if "price_per_photo" in update_data
                else album.price_per_photo
            )
            update_data["price_per_photo"] = self.normalize_album_pricing(
                allow_free_download=allow_free,
                price_per_photo=merged_price,
            )
            if "allow_free_download" in update_data:
                update_data["allow_free_download"] = allow_free

        for field, value in update_data.items():
            setattr(album, field, value)

        return self.repository.update(album)

    def delete_album(
        self,
        album_id: UUID,
        photographer_id: UUID,
        *,
        actor_role: UserRole | None = None,
    ) -> None:
        """Exclusão lógica do álbum e de todos os descendentes (dono ou administrador)."""
        album = self.repository.get_by_id_include_deleted(album_id)
        if not album:
            raise ValueError("Álbum não encontrado")
        is_admin = actor_role == UserRole.ADMIN
        if not is_admin and album.photographer_id != photographer_id:
            raise ValueError("Álbum não pertence ao fotógrafo")
        if album.deleted_at is not None:
            raise ValueError("Álbum já foi excluído")
        self.repository.soft_delete_branch(album)

    def admin_list_albums(
        self,
        *,
        skip: int = 0,
        limit: int = 50,
        search: str | None = None,
        photographer_id: UUID | None = None,
    ) -> tuple[list[Album], int]:
        return self.repository.admin_list_albums(
            skip=skip, limit=limit, search=search, photographer_id=photographer_id
        )

    def admin_soft_delete_album(self, album_id: UUID) -> None:
        """Exclusão lógica por administrador (qualquer fotógrafo)."""
        album = self.repository.get_by_id_include_deleted(album_id)
        if not album:
            raise ValueError("Álbum não encontrado")
        if album.deleted_at is not None:
            raise ValueError("Álbum já foi excluído")
        self.repository.soft_delete_branch(album)

    def admin_set_public_visibility(self, album_id: UUID, visible: bool) -> Album:
        """Ocultar / mostrar na listagem pública (raiz) ou publicar pasta (subálbum)."""
        album = self.repository.get_by_id(album_id)
        if not album:
            raise ValueError("Álbum não encontrado")
        if album.parent_album_id is not None:
            album.status = AlbumStatus.PUBLISHED if visible else AlbumStatus.DRAFT
        else:
            album.visible_in_public_list = visible
        return self.repository.update(album)

    def build_album_response_dict(
        self,
        album: Album,
        storage,
        photographer_slug: str | None,
        *,
        hide_financials: bool = False,
        access_role: str | None = None,
        list_extras: AlbumListExtras | None = None,
    ) -> dict:
        """Campos comuns para AlbumResponse (inclui contagens e capa)."""
        badge_url = None
        ph = getattr(album, "photographer", None)
        if ph is not None and getattr(ph, "badge_image_path", None):
            badge_url = storage.get_presigned_url(ph.badge_image_path, 604800)
        if list_extras is not None:
            cover_image = (
                storage.get_derivative_url(list_extras.cover_path, expiration=3600)
                if list_extras.cover_path
                else None
            )
            total_photos = list_extras.total_photos
            subalbum_count = list_extras.subalbum_count
        else:
            cover_image = self.get_resolved_cover_image(album, storage)
            total_photos = self.get_effective_photo_count(album.id)
            subalbum_count = self.repository.count_direct_children(album.id)
        data = {
            "id": album.id,
            "photographer_id": album.photographer_id,
            "photographer_slug": photographer_slug,
            "photographer_badge_url": badge_url,
            "name": album.name,
            "date": album.date,
            "status": album.status,
            "location": album.location,
            "cover_image": cover_image,
            "category": album.category,
            "category_slug": getattr(album, "category_slug", None),
            "price_per_photo": album.price_per_photo,
            "allow_free_download": album_chain_has_allow_free_download(self.db, album),
            "allow_progressive_discount": album.allow_progressive_discount,
            "allows_subalbums": getattr(album, "allows_subalbums", False) or False,
            "parent_album_id": getattr(album, "parent_album_id", None),
            "visible_in_public_list": getattr(album, "visible_in_public_list", False) or False,
            "accepts_enrollments": getattr(album, "accepts_enrollments", False) or False,
            "event_id": getattr(album, "event_id", None),
            "created_at": album.created_at,
            "total_photos": total_photos,
            "subalbum_count": subalbum_count,
            "access_role": access_role,
        }
        if hide_financials:
            data["price_per_photo"] = None
            data["allow_free_download"] = None
            data["allow_progressive_discount"] = None
        return data
