from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.api.dependencies import get_current_user, require_role
from app.models.user import User
from app.services.album_enrollment_service import AlbumEnrollmentService
from app.services.album_service import AlbumService
from app.services.storage_service import StorageService
from app.schemas.album_enrollment import AlbumEnrollmentResponse
from app.schemas.album import AlbumResponse
from app.api.albums import _album_response

router = APIRouter(prefix="/api/albums", tags=["album-enrollments"])
_storage = StorageService()


def _enrollment_response(enrollment, *, album_name: str | None = None) -> AlbumEnrollmentResponse:
    status = enrollment.status
    if hasattr(status, "value"):
        status = status.value
    user = getattr(enrollment, "user", None)
    album = getattr(enrollment, "album", None)
    return AlbumEnrollmentResponse(
        id=enrollment.id,
        album_id=enrollment.album_id,
        user_id=enrollment.user_id,
        user_email=user.email if user else "",
        status=str(status),
        album_name=album_name or (album.name if album else None),
        created_at=enrollment.created_at,
        reviewed_at=enrollment.reviewed_at,
    )


@router.get("/available", response_model=list[AlbumResponse])
def list_available_events(
    skip: int = 0,
    limit: int = 50,
    db: Session = Depends(get_db),
):
    """Eventos publicados que aceitam inscrição de fotógrafos."""
    service = AlbumEnrollmentService(db)
    album_service = AlbumService(db)
    albums = service.list_available_albums(skip=skip, limit=min(limit, 100))
    return [_album_response(album_service, a, _storage) for a in albums]


@router.get("/my-enrollments", response_model=list[AlbumEnrollmentResponse])
def list_my_enrollments(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["PHOTOGRAPHER", "ADMIN"])),
):
    service = AlbumEnrollmentService(db)
    rows = service.list_my_enrollments(current_user.id)
    return [_enrollment_response(r) for r in rows]


@router.post("/{album_id}/enroll", response_model=AlbumEnrollmentResponse, status_code=201)
def enroll_in_album(
    album_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["PHOTOGRAPHER", "ADMIN"])),
):
    service = AlbumEnrollmentService(db)
    try:
        row = service.enroll(album_id, current_user)
        row = service.enrollments.get_by_id(row.id)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    return _enrollment_response(row)


@router.get("/{album_id}/enrollments", response_model=list[AlbumEnrollmentResponse])
def list_pending_enrollments(
    album_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["PHOTOGRAPHER", "ADMIN"])),
):
    service = AlbumEnrollmentService(db)
    try:
        rows = service.list_pending_for_album(album_id, current_user)
    except ValueError as e:
        raise HTTPException(status_code=403, detail=str(e))
    return [_enrollment_response(r) for r in rows]


@router.post("/{album_id}/enrollments/{enrollment_id}/approve", response_model=AlbumEnrollmentResponse)
def approve_enrollment(
    album_id: UUID,
    enrollment_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["PHOTOGRAPHER", "ADMIN"])),
):
    service = AlbumEnrollmentService(db)
    try:
        row = service.approve(album_id, enrollment_id, current_user)
        row = service.enrollments.get_by_id(row.id)
    except ValueError as e:
        msg = str(e)
        code = 404 if "não encontrada" in msg.lower() else 400
        if "não pertence" in msg.lower():
            code = 403
        raise HTTPException(status_code=code, detail=msg)
    return _enrollment_response(row)


@router.post("/{album_id}/enrollments/{enrollment_id}/reject", response_model=AlbumEnrollmentResponse)
def reject_enrollment(
    album_id: UUID,
    enrollment_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["PHOTOGRAPHER", "ADMIN"])),
):
    service = AlbumEnrollmentService(db)
    try:
        row = service.reject(album_id, enrollment_id, current_user)
        row = service.enrollments.get_by_id(row.id)
    except ValueError as e:
        msg = str(e)
        code = 404 if "não encontrada" in msg.lower() else 400
        if "não pertence" in msg.lower():
            code = 403
        raise HTTPException(status_code=code, detail=msg)
    return _enrollment_response(row)
