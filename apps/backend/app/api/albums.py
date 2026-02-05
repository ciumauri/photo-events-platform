from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from uuid import UUID

from app.core.database import get_db
from app.services.album_service import AlbumService
from app.services.storage_service import StorageService
from app.schemas.album import AlbumCreate, AlbumUpdate, AlbumResponse
from app.api.dependencies import get_current_user, require_role
from app.models.user import User
from app.repositories.album_repository import _photographer_slug

router = APIRouter(prefix="/api/albums", tags=["albums"])
_storage = StorageService()


def _cover_image(service: AlbumService, album, storage: StorageService):
    """Resolve cover_image: capa definida ou thumbnail da primeira foto."""
    return service.get_resolved_cover_image(album, storage)


@router.get("/mine", response_model=list[AlbumResponse])
def list_my_albums(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["PHOTOGRAPHER", "ADMIN"])),
):
    """Lista álbuns do fotógrafo logado (qualquer status). Para dashboard."""
    service = AlbumService(db)
    albums = service.list_all_by_photographer(current_user.id)
    result = []
    for album in albums:
        result.append(
            AlbumResponse(
                id=album.id,
                photographer_id=album.photographer_id,
                photographer_slug=_photographer_slug(album.photographer),
                name=album.name,
                date=album.date,
                status=album.status,
                location=album.location,
                cover_image=_cover_image(service, album, _storage),
                category=album.category,
                price_per_photo=album.price_per_photo,
                allow_free_download=album.allow_free_download,
                allow_progressive_discount=album.allow_progressive_discount,
                created_at=album.created_at,
                total_photos=service._get_photo_count(album.id),
            )
        )
    return result


@router.get("/", response_model=list[AlbumResponse])
def list_albums(skip: int = 0, limit: int = 100, db: Session = Depends(get_db)):
    """Lista todos os álbuns"""
    service = AlbumService(db)
    albums = service.list_albums(skip=skip, limit=limit)
    # Converter para AlbumResponse com total_photos
    result = []
    for album in albums:
        album_dict = {
            "id": album.id,
            "photographer_id": album.photographer_id,
            "photographer_slug": _photographer_slug(album.photographer),
            "name": album.name,
            "date": album.date,
            "status": album.status,
            "location": album.location,
            "cover_image": _cover_image(service, album, _storage),
            "category": album.category,
            "price_per_photo": album.price_per_photo,
            "allow_free_download": album.allow_free_download,
            "allow_progressive_discount": album.allow_progressive_discount,
            "created_at": album.created_at,
            "total_photos": service._get_photo_count(album.id),
        }
        result.append(AlbumResponse(**album_dict))
    return result


@router.post("/", response_model=AlbumResponse, status_code=201)
def create_album(
    album_data: AlbumCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["PHOTOGRAPHER", "ADMIN"])),
):
    """Cria um novo álbum (apenas para fotógrafos)"""
    service = AlbumService(db)
    album = service.create_album(album_data, current_user.id)
    album_dict = {
        "id": album.id,
        "photographer_id": album.photographer_id,
        "photographer_slug": _photographer_slug(current_user),
        "name": album.name,
        "date": album.date,
        "status": album.status,
        "location": album.location,
        "cover_image": _cover_image(service, album, _storage),
        "category": album.category,
        "price_per_photo": album.price_per_photo,
        "allow_free_download": album.allow_free_download,
        "allow_progressive_discount": album.allow_progressive_discount,
        "created_at": album.created_at,
        "total_photos": service._get_photo_count(album.id),
    }
    return AlbumResponse(**album_dict)


@router.get("/{album_id}", response_model=AlbumResponse)
def get_album(album_id: str, db: Session = Depends(get_db)):
    """Obtém um álbum por ID"""
    try:
        album_uuid = UUID(album_id)
    except ValueError:
        raise HTTPException(
            status_code=422, detail=f"ID de álbum inválido: '{album_id}'. Esperado formato UUID."
        )

    service = AlbumService(db)
    album = service.get_album(album_uuid)
    if not album:
        raise HTTPException(status_code=404, detail="Álbum não encontrado")
    album_dict = {
        "id": album.id,
        "photographer_id": album.photographer_id,
        "photographer_slug": _photographer_slug(album.photographer),
        "name": album.name,
        "date": album.date,
        "status": album.status,
        "location": album.location,
        "cover_image": _cover_image(service, album, _storage),
        "category": album.category,
        "price_per_photo": album.price_per_photo,
        "allow_free_download": album.allow_free_download,
        "allow_progressive_discount": album.allow_progressive_discount,
        "created_at": album.created_at,
        "total_photos": service._get_photo_count(album_uuid),
    }
    return AlbumResponse(**album_dict)


@router.put("/{album_id}", response_model=AlbumResponse)
def update_album(
    album_id: str,
    album_data: AlbumUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["PHOTOGRAPHER", "ADMIN"])),
):
    """Atualiza um álbum (apenas o fotógrafo dono)"""
    try:
        album_uuid = UUID(album_id)
    except ValueError:
        raise HTTPException(
            status_code=422, detail=f"ID de álbum inválido: '{album_id}'. Esperado formato UUID."
        )

    service = AlbumService(db)
    try:
        album = service.update_album(album_uuid, album_data, current_user.id)
        album_dict = {
            "id": album.id,
            "photographer_id": album.photographer_id,
            "photographer_slug": _photographer_slug(album.photographer),
            "name": album.name,
            "date": album.date,
            "status": album.status,
            "location": album.location,
            "cover_image": _cover_image(service, album, _storage),
            "category": album.category,
            "price_per_photo": album.price_per_photo,
            "allow_free_download": album.allow_free_download,
            "allow_progressive_discount": album.allow_progressive_discount,
            "created_at": album.created_at,
            "total_photos": service._get_photo_count(album_uuid),
        }
        return AlbumResponse(**album_dict)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))


@router.delete("/{album_id}", status_code=204)
def delete_album(
    album_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["PHOTOGRAPHER", "ADMIN"])),
):
    """Exclui um álbum (exclusão lógica; apenas o fotógrafo dono)."""
    try:
        album_uuid = UUID(album_id)
    except ValueError:
        raise HTTPException(
            status_code=422, detail=f"ID de álbum inválido: '{album_id}'. Esperado formato UUID."
        )

    service = AlbumService(db)
    try:
        service.delete_album(album_uuid, current_user.id)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    return None
