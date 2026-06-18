from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from uuid import UUID

from app.core.database import get_db
from app.services.album_service import AlbumService
from app.services.storage_service import StorageService
from app.schemas.album import (
    AlbumCreate,
    AlbumUpdate,
    AlbumResponse,
    AlbumListResponse,
    AlbumCategoryOptionSchema,
)
from app.schemas.list_facets import ListFacetsResponse
from app.api.dependencies import get_current_user, require_role, OptionalUser
from app.models.user import User, UserRole
from app.repositories.album_repository import _photographer_slug
from app.services.album_permission_service import AlbumPermissionService
from app.services.album_member_service import AlbumMemberService

router = APIRouter(prefix="/api/albums", tags=["albums"])
_storage = StorageService()


def _album_response(
    service: AlbumService,
    album,
    storage: StorageService,
    current_user: User | None = None,
) -> AlbumResponse:
    slug = _photographer_slug(album.photographer)
    permissions = AlbumPermissionService(service.db)
    access_role = None
    hide_financials = False
    if current_user is not None:
        access_role = permissions.get_access_role(
            current_user.id, album.id, user_role=current_user.role
        )
        hide_financials = permissions.should_hide_financials(
            current_user.id, album.id, user_role=current_user.role
        )
    return AlbumResponse(
        **service.build_album_response_dict(
            album, storage, slug, hide_financials=hide_financials, access_role=access_role
        )
    )


def _album_responses(
    service: AlbumService,
    albums: list,
    storage: StorageService,
    current_user: User | None = None,
) -> list[AlbumResponse]:
    if not albums:
        return []
    extras = service.prefetch_list_extras(albums)
    permissions = AlbumPermissionService(service.db) if current_user is not None else None
    responses: list[AlbumResponse] = []
    for album in albums:
        slug = _photographer_slug(album.photographer)
        access_role = None
        hide_financials = False
        if permissions is not None and current_user is not None:
            access_role = permissions.get_access_role(
                current_user.id, album.id, user_role=current_user.role
            )
            hide_financials = permissions.should_hide_financials(
                current_user.id, album.id, user_role=current_user.role
            )
        responses.append(
            AlbumResponse(
                **service.build_album_response_dict(
                    album,
                    storage,
                    slug,
                    hide_financials=hide_financials,
                    access_role=access_role,
                    list_extras=extras.get(album.id),
                )
            )
        )
    return responses


@router.get("/mine", response_model=list[AlbumResponse])
def list_my_albums(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["PHOTOGRAPHER", "ADMIN"])),
):
    """Lista álbuns do fotógrafo logado (qualquer status). Para dashboard."""
    service = AlbumService(db)
    albums = service.list_all_by_photographer(current_user.id)
    return _album_responses(service, albums, _storage, current_user)


@router.get("/facets", response_model=ListFacetsResponse)
def list_album_facets(db: Session = Depends(get_db)):
    """Valores distintos para filtros da vitrine pública de álbuns."""
    service = AlbumService(db)
    data = service.public_album_facets()
    return ListFacetsResponse(
        locations=data.get("locations", []),
        date_months=data.get("date_months", []),
        category_slugs=data.get("category_slugs", []),
    )


@router.get("/", response_model=AlbumListResponse)
def list_albums(
    skip: int = Query(0, ge=0),
    limit: int = Query(24, ge=1, le=100),
    search: str | None = Query(None),
    location: str | None = Query(None),
    date_month: str | None = Query(None, description="Filtro YYYY-MM"),
    categories: list[str] | None = Query(None, description="Slugs de categoria"),
    db: Session = Depends(get_db),
):
    """Lista álbuns raiz publicáveis na home, com paginação e filtros."""
    service = AlbumService(db)
    albums, total = service.list_public_albums_page(
        skip=skip,
        limit=limit,
        search=search,
        category_slugs=categories,
        location=location,
        date_month=date_month,
    )
    return AlbumListResponse(
        items=_album_responses(service, albums, _storage),
        total=total,
        skip=skip,
        limit=limit,
    )


@router.get("/categories", response_model=list[AlbumCategoryOptionSchema])
def list_album_categories():
    """Lista opções de categoria (rótulo + slug + enum) — fonte de verdade no backend."""
    from app.data.album_categories_data import build_album_category_options

    return build_album_category_options()


@router.get("/collaborating", response_model=list[AlbumResponse])
def list_collaborating_albums(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["PHOTOGRAPHER", "ADMIN"])),
):
    """Álbuns em que o fotógrafo foi convidado para enviar fotos (não é dono)."""
    member_service = AlbumMemberService(db)
    album_service = AlbumService(db)
    albums = member_service.list_collaborating_albums(current_user.id)
    return _album_responses(album_service, albums, _storage, current_user)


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
    permissions = AlbumPermissionService(db)
    if not permissions.can_view_album(
        current_user.id if current_user else None,
        album_uuid,
        user_role=current_user.role if current_user else None,
    ):
        raise HTTPException(status_code=404, detail="Álbum não encontrado")

    can_see_all = False
    if current_user is not None:
        is_admin = current_user.role == UserRole.ADMIN
        if is_admin:
            can_see_all = True
        elif permissions.is_owner(current_user.id, album_uuid):
            can_see_all = True
        elif permissions.is_direct_member(current_user.id, album_uuid):
            can_see_all = True
        elif permissions.can_upload(current_user.id, album_uuid, is_admin=is_admin):
            # Fotógrafos aprovados no evento (sem album_members direto) precisam ver pastas em rascunho.
            can_see_all = True
    children = service.list_subalbums(album_uuid, published_only=not can_see_all)
    return _album_responses(service, children, _storage, current_user)


@router.get("/{album_id}", response_model=AlbumResponse)
def get_album(
    album_id: str,
    db: Session = Depends(get_db),
    current_user: User | None = Depends(OptionalUser),
):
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

    permissions = AlbumPermissionService(db)
    if not permissions.can_view_album(
        current_user.id if current_user else None,
        album_uuid,
        user_role=current_user.role if current_user else None,
    ):
        raise HTTPException(status_code=404, detail="Álbum não encontrado")

    return _album_response(service, album, _storage, current_user)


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
