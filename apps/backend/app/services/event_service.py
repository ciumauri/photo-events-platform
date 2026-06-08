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

    def create_event(self, data: EventCreate, organizer_id: UUID) -> Event:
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
            cat_enum = AlbumCategory.FESTIVAL
            canonical_slug = None

        allow_free = bool(data.allow_free_download)
        price_norm = AlbumService.normalize_album_pricing(
            allow_free_download=allow_free,
            price_per_photo=data.price_per_photo,
        )

        event = Event(
            organizer_id=organizer_id,
            name=data.name.strip(),
            description=data.description,
            start_date=data.start_date,
            end_date=data.end_date,
            status=data.status,
            location=data.location,
            cover_image=None,
            category=cat_enum,
            category_slug=canonical_slug,
            price_per_photo=price_norm,
            allow_free_download=allow_free,
            allow_progressive_discount=data.allow_progressive_discount,
            accepts_enrollments=data.accepts_enrollments,
            visible_in_public_list=data.visible_in_public_list,
        )
        return self.events.create(event)

    def update_event(self, event_id: UUID, data: EventUpdate, organizer_id: UUID) -> Event:
        event = self.events.get_by_id(event_id)
        if not event:
            raise ValueError("Evento não encontrado.")
        if event.organizer_id != organizer_id:
            raise ValueError("Evento não pertence ao organizador.")

        update_data = data.model_dump(exclude_unset=True)
        update_data.pop("cover_image", None)

        if "category_slug" in update_data:
            slug_raw = update_data.pop("category_slug")
            slug = (slug_raw or "").strip() if slug_raw else None
            if slug:
                cat_enum, canonical = resolve_slug_to_category_enum(slug)
                update_data["category"] = cat_enum
                update_data["category_slug"] = canonical
            else:
                update_data["category_slug"] = None

        if "allow_free_download" in update_data or "price_per_photo" in update_data:
            allow_free = bool(
                update_data.get("allow_free_download", event.allow_free_download)
            )
            merged_price = update_data.get("price_per_photo", event.price_per_photo)
            update_data["price_per_photo"] = AlbumService.normalize_album_pricing(
                allow_free_download=allow_free,
                price_per_photo=merged_price,
            )
            update_data["allow_free_download"] = allow_free

        for field, value in update_data.items():
            setattr(event, field, value)
        return self.events.update(event)

    def delete_event(self, event_id: UUID, organizer_id: UUID) -> None:
        event = self.events.get_by_id(event_id)
        if not event:
            raise ValueError("Evento não encontrado.")
        if event.organizer_id != organizer_id:
            raise ValueError("Evento não pertence ao organizador.")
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
        """Cria álbum no evento (ex.: São Gonçalo)."""
        event = self.events.get_by_id(event_id)
        if not event:
            raise ValueError("Evento não encontrado.")
        if event.organizer_id != organizer_id:
            raise ValueError("Evento não pertence ao organizador.")

        album = Album(
            event_id=event_id,
            photographer_id=organizer_id,
            name=data.name.strip(),
            date=data.date,
            status=AlbumStatus.DRAFT,
            location=data.location or event.location,
            cover_image=None,
            category=event.category,
            category_slug=event.category_slug,
            price_per_photo=event.price_per_photo,
            allow_free_download=event.allow_free_download,
            allow_progressive_discount=event.allow_progressive_discount,
            allows_subalbums=bool(data.allows_subalbums),
            parent_album_id=None,
            accepts_enrollments=False,
            visible_in_public_list=False,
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
            raise ValueError("Pastas só podem ser criadas dentro de um álbum do evento.")
        if not album.event_id:
            raise ValueError("Este álbum não pertence a um evento.")
        if not getattr(album, "allows_subalbums", False):
            raise ValueError("Este álbum não permite pastas. Ative a opção no álbum.")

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

    def build_event_response_dict(self, event: Event, *, album_count: int | None = None) -> dict:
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
            "cover_image": event.cover_image,
            "category": category,
            "category_slug": event.category_slug,
            "price_per_photo": event.price_per_photo,
            "allow_free_download": event.allow_free_download,
            "allow_progressive_discount": event.allow_progressive_discount,
            "accepts_enrollments": event.accepts_enrollments,
            "visible_in_public_list": event.visible_in_public_list,
            "created_at": event.created_at,
            "album_count": count,
        }
