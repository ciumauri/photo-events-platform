from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.api.dependencies import get_current_user, require_role
from app.models.user import User
from app.services.event_service import EventService
from app.services.album_service import AlbumService
from app.services.storage_service import StorageService
from app.schemas.event import EventCreate, EventUpdate, EventResponse, EventAlbumCreate, EventFolderCreate
from app.schemas.album import AlbumResponse
from app.api.albums import _album_response

router = APIRouter(prefix="/api/events", tags=["events"])
_storage = StorageService()


def _event_response(service: EventService, event) -> EventResponse:
    return EventResponse(**service.build_event_response_dict(event))


@router.get("/mine", response_model=list[EventResponse])
def list_my_events(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["PHOTOGRAPHER", "ADMIN"])),
):
    """Eventos criados pelo organizador (ex.: São João 2026)."""
    service = EventService(db)
    events = service.list_by_organizer(current_user.id)
    return [_event_response(service, e) for e in events]


@router.get("/available", response_model=list[EventResponse])
def list_available_events(
    skip: int = 0,
    limit: int = 50,
    db: Session = Depends(get_db),
):
    """Eventos publicados que aceitam inscrição de fotógrafos."""
    service = EventService(db)
    events = service.list_available(skip=skip, limit=min(limit, 100))
    return [_event_response(service, e) for e in events]


@router.post("/", response_model=EventResponse, status_code=201)
def create_event(
    body: EventCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["PHOTOGRAPHER", "ADMIN"])),
):
    service = EventService(db)
    try:
        event = service.create_event(body, current_user.id)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    return _event_response(service, event)


@router.get("/{event_id}", response_model=EventResponse)
def get_event(event_id: UUID, db: Session = Depends(get_db)):
    service = EventService(db)
    event = service.get_event(event_id)
    if not event:
        raise HTTPException(status_code=404, detail="Evento não encontrado.")
    return _event_response(service, event)


@router.patch("/{event_id}", response_model=EventResponse)
def update_event(
    event_id: UUID,
    body: EventUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["PHOTOGRAPHER", "ADMIN"])),
):
    service = EventService(db)
    try:
        event = service.update_event(event_id, body, current_user.id)
    except ValueError as e:
        code = 404 if "não encontrado" in str(e).lower() else 403
        raise HTTPException(status_code=code, detail=str(e))
    return _event_response(service, event)


@router.delete("/{event_id}", status_code=204)
def delete_event(
    event_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["PHOTOGRAPHER", "ADMIN"])),
):
    service = EventService(db)
    try:
        service.delete_event(event_id, current_user.id)
    except ValueError as e:
        code = 404 if "não encontrado" in str(e).lower() else 403
        raise HTTPException(status_code=code, detail=str(e))


@router.get("/{event_id}/albums", response_model=list[AlbumResponse])
def list_event_albums(
    event_id: UUID,
    include_folders: bool = False,
    db: Session = Depends(get_db),
    current_user: User | None = Depends(get_current_user),
):
    """Álbuns do evento (ex.: São Gonçalo). Com include_folders=true, inclui pastas (dia 1)."""
    event_service = EventService(db)
    album_service = AlbumService(db)
    try:
        albums = (
            event_service.list_all_albums_in_event(event_id)
            if include_folders
            else event_service.list_albums(event_id)
        )
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    return [
        _album_response(album_service, a, _storage, current_user)
        for a in albums
    ]


@router.post("/{event_id}/albums", response_model=AlbumResponse, status_code=201)
def create_event_album(
    event_id: UUID,
    body: EventAlbumCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["PHOTOGRAPHER", "ADMIN"])),
):
    """Cria álbum dentro do evento (ex.: São Gonçalo)."""
    event_service = EventService(db)
    album_service = AlbumService(db)
    try:
        album = event_service.create_album_in_event(event_id, body, current_user.id)
    except ValueError as e:
        code = 404 if "não encontrado" in str(e).lower() else 403
        raise HTTPException(status_code=code, detail=str(e))
    return _album_response(album_service, album, _storage, current_user)


@router.post("/albums/{album_id}/folders", response_model=AlbumResponse, status_code=201)
def create_album_folder(
    album_id: UUID,
    body: EventFolderCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["PHOTOGRAPHER", "ADMIN"])),
):
    """Cria pasta dentro do álbum (ex.: dia 1). Upload de fotos vai na pasta."""
    event_service = EventService(db)
    album_service = AlbumService(db)
    try:
        folder = event_service.create_folder_in_album(album_id, body, current_user.id)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    return _album_response(album_service, folder, _storage, current_user)
