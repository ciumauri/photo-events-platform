from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from uuid import UUID

from app.core.database import get_db
from app.services.album_service import AlbumService
from app.services.storage_service import StorageService
from app.schemas.album import (
    AlbumCreate,
    AlbumUpdate,
    AlbumResponse,
    AlbumCategoryOptionSchema,
)
from app.api.dependencies import get_current_user, require_role, OptionalUser
from app.models.user import User, UserRole
from app.repositories.album_repository import _photographer_slug

router = APIRouter(prefix="/api/albums", tags=["albums"])
_storage = StorageService()


def _album_response(service: AlbumService, album, storage: StorageService) -> AlbumResponse:
    slug = _photographer_slug(album.photographer)
    return AlbumResponse(**service.build_album_response_dict(album, storage, slug))


@router.get("/mine", response_model=list[AlbumResponse])
def list_my_albums(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["PHOTOGRAPHER", "ADMIN"])),
):
    """Lista álbuns do fotógrafo logado (qualquer status). Para dashboard."""
    service = AlbumService(db)
    albums = service.list_all_by_photographer(current_user.id)
    return [_album_response(service, album, _storage) for album in albums]


@router.get("/", response_model=list[AlbumResponse])
def list_albums(skip: int = 0, limit: int = 100, db: Session = Depends(get_db)):
    """Lista álbuns raiz publicáveis na home (sem subálbuns soltos)."""
    service = AlbumService(db)
    albums = service.list_albums(skip=skip, limit=limit)
    return [_album_response(service, album, _storage) for album in albums]


@router.get("/categories", response_model=list[AlbumCategoryOptionSchema])
def list_album_categories():
    """Lista opções de categoria (rótulo + slug + enum) — fonte de verdade no backend."""
    from app.data.album_categories_data import build_album_category_options

    return build_album_category_options()


@router.post("/", response_model=AlbumResponse, status_code=201)
def create_album(
    album_data: AlbumCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["PHOTOGRAPHER", "ADMIN"])),
):
    """Cria um novo álbum (apenas para fotógrafos)"""
    service = AlbumService(db)
    try:
        album = service.create_album(album_data, current_user.id)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    return _album_response(service, album, _storage)


@router.get("/{album_id}/subalbums", response_model=list[AlbumResponse])
def list_subalbums(
    album_id: str,
    db: Session = Depends(get_db),
    current_user: User | None = Depends(OptionalUser),
):
    """Lista subálbuns diretos (ordenados por data). Visitantes: só publicados; dono/admin: todos."""
    try:
        album_uuid = UUID(album_id)
    except ValueError:
        raise HTTPException(
            status_code=422, detail=f"ID de álbum inválido: '{album_id}'. Esperado formato UUID."
        )
    service = AlbumService(db)
    parent = service.get_album(album_uuid)
    if not parent:
        raise HTTPException(status_code=404, detail="Álbum não encontrado")
    owner = current_user is not None and (
        current_user.role == UserRole.ADMIN
        or (
            current_user.role == UserRole.PHOTOGRAPHER
            and parent.photographer_id == current_user.id
        )
    )
    children = service.list_subalbums(album_uuid, published_only=not owner)
    return [_album_response(service, a, _storage) for a in children]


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
    return _album_response(service, album, _storage)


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
        return _album_response(service, album, _storage)
    except ValueError as e:
        msg = str(e)
        low = msg.lower()
        code = (
            404
            if ("não encontrado" in low or "não pertence" in low)
            else 400
        )
        raise HTTPException(status_code=code, detail=msg)


@router.delete("/{album_id}", status_code=204)
def delete_album(
    album_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["PHOTOGRAPHER", "ADMIN"])),
):
    """Exclui um álbum (exclusão lógica): fotógrafo dono ou administrador."""
    try:
        album_uuid = UUID(album_id)
    except ValueError:
        raise HTTPException(
            status_code=422, detail=f"ID de álbum inválido: '{album_id}'. Esperado formato UUID."
        )

    service = AlbumService(db)
    try:
        service.delete_album(album_uuid, current_user.id, actor_role=current_user.role)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    return None
