from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile, File, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.api.dependencies import get_current_user, require_role, OptionalUser
from app.models.user import User
from app.services.event_service import EventService
from app.services.album_service import AlbumService
from app.services.storage_service import StorageService
from app.services.event_cover_image_service import normalize_event_cover_jpeg
from app.schemas.event import EventCreate, EventUpdate, EventResponse, EventListResponse, EventAlbumCreate, EventFolderCreate
from app.schemas.list_facets import ListFacetsResponse
from app.schemas.album import AlbumResponse
from app.api.albums import _album_response

router = APIRouter(prefix="/api/events", tags=["events"])
_storage = StorageService()


def _event_response(
    service: EventService,
    event,
    *,
    pricing_map: dict | None = None,
) -> EventResponse:
    return EventResponse(
        **service.build_event_response_dict(event, storage=_storage, pricing_map=pricing_map)
    )


@router.get("/mine", response_model=list[EventResponse])
def list_my_events(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["PHOTOGRAPHER", "ADMIN"])),
):
    """Eventos criados pelo organizador (ex.: São João 2026)."""
    service = EventService(db)
    events = service.list_by_organizer(current_user.id)
    pricing_map = service.events.aggregate_root_album_pricing_by_event_ids([e.id for e in events])
    return [_event_response(service, e, pricing_map=pricing_map) for e in events]


@router.get("/available/facets", response_model=ListFacetsResponse)
def list_available_event_facets(db: Session = Depends(get_db)):
    """Valores distintos para filtros de eventos disponíveis."""
    service = EventService(db)
    data = service.available_event_facets()
    return ListFacetsResponse(
        locations=data.get("locations", []),
        date_months=data.get("date_months", []),
        category_slugs=data.get("category_slugs", []),
    )


@router.get("/available", response_model=EventListResponse)
def list_available_events(
    skip: int = Query(0, ge=0),
    limit: int = Query(24, ge=1, le=100),
    search: str | None = Query(None),
    location: str | None = Query(None),
    date_month: str | None = Query(None, description="Filtro YYYY-MM"),
    category: str | None = Query(None, description="Slug de categoria"),
    db: Session = Depends(get_db),
    current_user: User | None = Depends(OptionalUser),
):
    """Eventos publicados que aceitam inscrição de fotógrafos."""
    service = EventService(db)
    events, total = service.list_available_page(
        skip=skip,
        limit=limit,
        search=search,
        category_slug=category,
        location=location,
        date_month=date_month,
        exclude_organizer_id=current_user.id if current_user else None,
    )
    pricing_map = service.events.aggregate_root_album_pricing_by_event_ids([e.id for e in events])
    return EventListResponse(
        items=[_event_response(service, e, pricing_map=pricing_map) for e in events],
        total=total,
        skip=skip,
        limit=limit,
    )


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


@router.post("/{event_id}/cover-image", response_model=EventResponse)
async def upload_event_cover_image(
    event_id: UUID,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["PHOTOGRAPHER", "ADMIN"])),
):
    """Envia imagem de capa do evento; é redimensionada e guardada como JPEG."""
    content = await file.read()
    if len(content) == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Arquivo vazio",
        )
    try:
        jpeg_bytes = normalize_event_cover_jpeg(content)
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e),
        ) from e
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Não foi possível processar a imagem. Use JPG, PNG, GIF ou WebP.",
        )

    service = EventService(db)
    try:
        event = service.set_event_cover(event_id, current_user.id, jpeg_bytes, _storage)
    except ValueError as e:
        code = 404 if "não encontrado" in str(e).lower() else 403
        raise HTTPException(status_code=code, detail=str(e))
    return _event_response(service, event)


@router.delete("/{event_id}/cover-image", response_model=EventResponse)
def delete_event_cover_image(
    event_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["PHOTOGRAPHER", "ADMIN"])),
):
    """Remove a imagem de capa do evento."""
    service = EventService(db)
    try:
        event = service.remove_event_cover(event_id, current_user.id, _storage)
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
        service.delete_event(event_id, current_user.id, _storage)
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
