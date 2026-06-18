from decimal import Decimal
from uuid import UUID

from sqlalchemy.orm import Session

from app.models.event import Event
from app.models.album import Album, AlbumStatus, AlbumCategory
from app.repositories.event_repository import EventRepository
from app.repositories.album_repository import AlbumRepository
from app.schemas.event import EventCreate, EventUpdate, EventAlbumCreate, EventFolderCreate
from app.data.album_categories_data import resolve_slug_to_category_enum
from app.services.album_service import AlbumService
from app.services.storage_service import StorageService


_COVER_URL_TTL_SEC = 604800  # 7 dias


class EventService:
    def __init__(self, db: Session):
        self.db = db
        self.events = EventRepository(db)
        self.albums = AlbumRepository(db)
        self.album_service = AlbumService(db)

    def get_event(self, event_id: UUID) -> Event | None:
        return self.events.get_by_id(event_id)

    def list_by_organizer(self, organizer_id: UUID) -> list[Event]:
        return self.events.list_by_organizer(organizer_id)

    def list_available(self, skip: int = 0, limit: int = 50) -> list[Event]:
        return self.events.list_available(skip=skip, limit=limit)

    def list_available_page(
        self,
        *,
        skip: int = 0,
        limit: int = 24,
        search: str | None = None,
        category_slug: str | None = None,
        location: str | None = None,
        date_month: str | None = None,
        exclude_organizer_id: UUID | None = None,
    ) -> tuple[list[Event], int]:
        items = self.events.list_available(
            skip=skip,
            limit=limit,
            search=search,
            category_slug=category_slug,
            location=location,
            date_month=date_month,
            exclude_organizer_id=exclude_organizer_id,
        )
        total = self.events.count_available(
            search=search,
            category_slug=category_slug,
            location=location,
            date_month=date_month,
            exclude_organizer_id=exclude_organizer_id,
        )
        return items, total

    def available_event_facets(self) -> dict[str, list[str]]:
        return self.events.available_event_facets()

    def create_event(self, data: EventCreate, organizer_id: UUID) -> Event:
        event = Event(
            organizer_id=organizer_id,
            name=data.name.strip(),
            description=data.description,
            start_date=data.start_date,
            end_date=data.end_date,
            status=data.status,
            location=data.location,
            cover_image=None,
            category=None,
            category_slug=None,
            price_per_photo=None,
            allow_free_download=False,
            allow_progressive_discount=False,
            accepts_enrollments=data.accepts_enrollments,
            visible_in_public_list=data.visible_in_public_list,
        )
        return self.events.create(event)

    def get_resolved_cover_image(self, event: Event, storage: StorageService) -> str | None:
        """URL da capa: link externo ou presigned/CDN para path no bucket."""
        raw = (event.cover_image or "").strip()
        if not raw:
            return None
        if raw.startswith("http://") or raw.startswith("https://"):
            return raw
        url = storage.get_derivative_url(raw, expiration=_COVER_URL_TTL_SEC)
        if url:
            return url
        return storage.get_presigned_url(raw, expiration=_COVER_URL_TTL_SEC)

    def set_event_cover(
        self,
        event_id: UUID,
        organizer_id: UUID,
        jpeg_bytes: bytes,
        storage: StorageService,
    ) -> Event:
        event = self.events.get_by_id(event_id)
        if not event:
            raise ValueError("Evento não encontrado.")
        if event.organizer_id != organizer_id:
            raise ValueError("Evento não pertence ao organizador.")

        if event.cover_image and not (
            event.cover_image.startswith("http://") or event.cover_image.startswith("https://")
        ):
            storage.delete_photo(event.cover_image)

        event.cover_image = storage.upload_event_cover_jpeg(event_id, jpeg_bytes)
        return self.events.update(event)

    def remove_event_cover(
        self,
        event_id: UUID,
        organizer_id: UUID,
        storage: StorageService,
    ) -> Event:
        event = self.events.get_by_id(event_id)
        if not event:
            raise ValueError("Evento não encontrado.")
        if event.organizer_id != organizer_id:
            raise ValueError("Evento não pertence ao organizador.")

        if event.cover_image and not (
            event.cover_image.startswith("http://") or event.cover_image.startswith("https://")
        ):
            storage.delete_photo(event.cover_image)
        event.cover_image = None
        return self.events.update(event)

    def update_event(self, event_id: UUID, data: EventUpdate, organizer_id: UUID) -> Event:
        event = self.events.get_by_id(event_id)
        if not event:
            raise ValueError("Evento não encontrado.")
        if event.organizer_id != organizer_id:
            raise ValueError("Evento não pertence ao organizador.")

        update_data = data.model_dump(exclude_unset=True)
        update_data.pop("cover_image", None)

        for field, value in update_data.items():
            setattr(event, field, value)
        return self.events.update(event)

    def delete_event(
        self,
        event_id: UUID,
        organizer_id: UUID,
        storage: StorageService | None = None,
    ) -> None:
        event = self.events.get_by_id(event_id)
        if not event:
            raise ValueError("Evento não encontrado.")
        if event.organizer_id != organizer_id:
            raise ValueError("Evento não pertence ao organizador.")

        if storage and event.cover_image and not (
            event.cover_image.startswith("http://") or event.cover_image.startswith("https://")
        ):
            storage.delete_photo(event.cover_image)

        for album in self.events.list_albums(event_id):
            self.albums.soft_delete_branch(album)

        self.events.soft_delete(event)

    def list_albums(self, event_id: UUID) -> list[Album]:
        if not self.events.get_by_id(event_id):
            raise ValueError("Evento não encontrado.")
        return self.events.list_albums(event_id)

    def list_all_albums_in_event(self, event_id: UUID) -> list[Album]:
        if not self.events.get_by_id(event_id):
            raise ValueError("Evento não encontrado.")
        return self.events.list_all_albums_in_event(event_id)

    def create_album_in_event(
        self, event_id: UUID, data: EventAlbumCreate, organizer_id: UUID
    ) -> Album:
        """Cria álbum no evento (ex.: São Gonçalo) com preço e categoria próprios."""
        event = self.events.get_by_id(event_id)
        if not event:
            raise ValueError("Evento não encontrado.")
        if event.organizer_id != organizer_id:
            raise ValueError("Evento não pertence ao organizador.")

        slug_raw = data.category_slug
        slug = (slug_raw or "").strip() if slug_raw else None
        if slug:
            cat_enum, canonical_slug = resolve_slug_to_category_enum(slug)
        elif data.category is not None:
            if data.category == AlbumCategory.OUTRO:
                raise ValueError("Use category_slug do catálogo.")
            cat_enum = data.category
            canonical_slug = None
        else:
            raise ValueError("Informe a categoria do álbum (category_slug).")

        allow_free = bool(data.allow_free_download)
        price_norm = AlbumService.normalize_album_pricing(
            allow_free_download=allow_free,
            price_per_photo=data.price_per_photo,
        )

        album = Album(
            event_id=event_id,
            photographer_id=organizer_id,
            name=data.name.strip(),
            date=data.date,
            status=data.status,
            location=data.location or event.location,
            cover_image=None,
            category=cat_enum,
            category_slug=canonical_slug,
            price_per_photo=price_norm,
            allow_free_download=allow_free,
            allow_progressive_discount=data.allow_progressive_discount,
            allows_subalbums=bool(data.allows_subalbums),
            parent_album_id=None,
            accepts_enrollments=False,
            visible_in_public_list=data.visible_in_public_list,
        )
        return self.albums.create(album)

    def create_folder_in_album(
        self, album_id: UUID, data: EventFolderCreate, organizer_id: UUID
    ) -> Album:
        """Cria pasta no álbum (ex.: dia 1). Fotos vão aqui."""
        album = self.albums.get_by_id(album_id)
        if not album:
            raise ValueError("Álbum não encontrado.")
        if album.photographer_id != organizer_id:
            raise ValueError("Álbum não pertence ao organizador.")
        if album.parent_album_id is not None:
            raise ValueError("Pastas só podem ser criadas dentro de um álbum raiz.")
        if not getattr(album, "allows_subalbums", False):
            album.allows_subalbums = True
            self.albums.update(album)

        folder = Album(
            event_id=album.event_id,
            photographer_id=organizer_id,
            name=data.name.strip(),
            date=data.date,
            status=album.status,
            location=album.location,
            cover_image=None,
            category=album.category,
            category_slug=album.category_slug,
            price_per_photo=album.price_per_photo,
            allow_free_download=album.allow_free_download,
            allow_progressive_discount=album.allow_progressive_discount,
            allows_subalbums=False,
            parent_album_id=album.id,
            accepts_enrollments=False,
            visible_in_public_list=False,
        )
        return self.albums.create(folder)

    def resolve_event_pricing(
        self,
        event: Event,
        *,
        pricing_map: dict | None = None,
    ) -> dict:
        """Preço exibido no card: agrega álbuns raiz; sem álbuns usa campos do evento."""
        aggregated = (
            pricing_map.get(event.id)
            if pricing_map and event.id in pricing_map
            else self.events.aggregate_root_album_pricing_for_event(event.id)
        )
        if aggregated.get("has_albums"):
            return aggregated
        return {
            "has_albums": False,
            "price_per_photo": event.price_per_photo,
            "price_per_photo_max": None,
            "allow_free_download": event.allow_free_download,
            "allow_progressive_discount": event.allow_progressive_discount,
        }

    def build_event_response_dict(
        self,
        event: Event,
        *,
        album_count: int | None = None,
        storage: StorageService | None = None,
        pricing_map: dict | None = None,
    ) -> dict:
        org = getattr(event, "organizer", None)
        slug = None
        name = None
        if org:
            slug = org.slug if getattr(org, "slug", None) else (
                org.email.split("@")[0] if org.email else None
            )
            name = org.email.split("@")[0] if org.email else None
        count = album_count if album_count is not None else self.events.count_albums(event.id)
        status = event.status.value if hasattr(event.status, "value") else event.status
        category = event.category.value if hasattr(event.category, "value") else event.category
        pricing = self.resolve_event_pricing(event, pricing_map=pricing_map)
        return {
            "id": event.id,
            "organizer_id": event.organizer_id,
            "organizer_slug": slug,
            "organizer_name": name,
            "name": event.name,
            "description": event.description,
            "start_date": event.start_date,
            "end_date": event.end_date,
            "status": status,
            "location": event.location,
            "cover_image": (
                self.get_resolved_cover_image(event, storage)
                if storage
                else event.cover_image
            ),
            "category": category,
            "category_slug": event.category_slug,
            "price_per_photo": pricing["price_per_photo"],
            "price_per_photo_max": pricing.get("price_per_photo_max"),
            "allow_free_download": pricing["allow_free_download"],
            "allow_progressive_discount": pricing["allow_progressive_discount"],
            "accepts_enrollments": event.accepts_enrollments,
            "visible_in_public_list": event.visible_in_public_list,
            "created_at": event.created_at,
            "album_count": count,
        }
