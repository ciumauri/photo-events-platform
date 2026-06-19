from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.api.dependencies import get_current_user, require_role
from app.models.user import User
from app.models.event_enrollment import EventEnrollmentStatus
from app.services.event_enrollment_service import EventEnrollmentService
from app.services.event_service import EventService
from app.services.storage_service import StorageService
from app.schemas.event_enrollment import EventEnrollmentResponse
from app.schemas.event import EventResponse

router = APIRouter(prefix="/api/events", tags=["event-enrollments"])
_storage = StorageService()


def _enrollment_response(
    enrollment,
    *,
    event_name: str | None = None,
    album_count: int = 0,
    event_service: EventService | None = None,
    pricing_map: dict | None = None,
) -> EventEnrollmentResponse:
    status = enrollment.status
    if hasattr(status, "value"):
        status = status.value
    user = getattr(enrollment, "user", None)
    event = getattr(enrollment, "event", None)
    org = getattr(event, "organizer", None) if event else None
    org_slug = None
    org_name = None
    if org:
        org_slug = org.slug if getattr(org, "slug", None) else (
            org.email.split("@")[0] if org.email else None
        )
        org_name = org.email.split("@")[0] if org.email else None
    pricing = (
        event_service.resolve_event_pricing(event, pricing_map=pricing_map)
        if event_service and event
        else {}
    )
    return EventEnrollmentResponse(
        id=enrollment.id,
        event_id=enrollment.event_id,
        user_id=enrollment.user_id,
        user_email=user.email if user else "",
        status=str(status),
        event_name=event_name or (event.name if event else None),
        event_start_date=event.start_date if event else None,
        event_end_date=event.end_date if event else None,
        event_location=event.location if event else None,
        event_cover_image=(
            event_service.get_resolved_cover_image(event, _storage)
            if event_service and event
            else (event.cover_image if event else None)
        ),
        organizer_name=org_name,
        organizer_slug=org_slug,
        event_category_slug=event.category_slug if event else None,
        event_price_per_photo=pricing.get("price_per_photo"),
        event_price_per_photo_max=pricing.get("price_per_photo_max"),
        event_allow_free_download=bool(pricing.get("allow_free_download")),
        album_count=album_count,
        created_at=enrollment.created_at,
        reviewed_at=enrollment.reviewed_at,
    )


@router.get("/my-enrollments", response_model=list[EventEnrollmentResponse])
def list_my_enrollments(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["PHOTOGRAPHER", "ADMIN"])),
):
    service = EventEnrollmentService(db)
    event_service = EventService(db)
    rows = service.list_my_enrollments(current_user.id)
    pricing_map = event_service.events.aggregate_root_album_pricing_by_event_ids(
        list({r.event_id for r in rows})
    )
    return [
        _enrollment_response(
            r,
            album_count=event_service.events.count_albums(r.event_id),
            event_service=event_service,
            pricing_map=pricing_map,
        )
        for r in rows
    ]


@router.post("/{event_id}/enroll", response_model=EventEnrollmentResponse, status_code=201)
def enroll_in_event(
    event_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["PHOTOGRAPHER", "ADMIN"])),
):
    service = EventEnrollmentService(db)
    event_service = EventService(db)
    try:
        row = service.enroll(event_id, current_user)
        row = service.enrollments.get_by_id(row.id)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    return _enrollment_response(
        row,
        event_service=event_service,
        pricing_map=event_service.events.aggregate_root_album_pricing_by_event_ids([row.event_id]),
    )


@router.get("/{event_id}/enrollments", response_model=list[EventEnrollmentResponse])
def list_event_enrollments(
    event_id: UUID,
    status: str | None = Query(
        default="PENDING",
        description="PENDING, APPROVED, REJECTED ou ALL (todas as inscrições)",
    ),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["PHOTOGRAPHER", "ADMIN"])),
):
    service = EventEnrollmentService(db)
    event_service = EventService(db)
    status_key = (status or "PENDING").strip().upper()
    status_filter: EventEnrollmentStatus | None
    if status_key == "ALL":
        status_filter = None
    else:
        try:
            status_filter = EventEnrollmentStatus(status_key)
        except ValueError as e:
            raise HTTPException(
                status_code=400,
                detail="status deve ser PENDING, APPROVED, REJECTED ou ALL",
            ) from e
    try:
        rows = service.list_for_event(event_id, current_user, status=status_filter)
    except ValueError as e:
        raise HTTPException(status_code=403, detail=str(e))
    pricing_map = event_service.events.aggregate_root_album_pricing_by_event_ids([event_id])
    return [
        _enrollment_response(r, event_service=event_service, pricing_map=pricing_map)
        for r in rows
    ]


@router.post("/{event_id}/enrollments/{enrollment_id}/approve", response_model=EventEnrollmentResponse)
def approve_enrollment(
    event_id: UUID,
    enrollment_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["PHOTOGRAPHER", "ADMIN"])),
):
    service = EventEnrollmentService(db)
    event_service = EventService(db)
    try:
        row = service.approve(event_id, enrollment_id, current_user)
        row = service.enrollments.get_by_id(row.id)
    except ValueError as e:
        msg = str(e)
        code = 404 if "não encontrada" in msg.lower() else 400
        if "não pertence" in msg.lower():
            code = 403
        raise HTTPException(status_code=code, detail=msg)
    return _enrollment_response(
        row,
        event_service=event_service,
        pricing_map=event_service.events.aggregate_root_album_pricing_by_event_ids([row.event_id]),
    )


@router.post("/{event_id}/enrollments/{enrollment_id}/reject", response_model=EventEnrollmentResponse)
def reject_enrollment(
    event_id: UUID,
    enrollment_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["PHOTOGRAPHER", "ADMIN"])),
):
    service = EventEnrollmentService(db)
    event_service = EventService(db)
    try:
        row = service.reject(event_id, enrollment_id, current_user)
        row = service.enrollments.get_by_id(row.id)
    except ValueError as e:
        msg = str(e)
        code = 404 if "não encontrada" in msg.lower() else 400
        if "não pertence" in msg.lower():
            code = 403
        raise HTTPException(status_code=code, detail=msg)
    return _enrollment_response(
        row,
        event_service=event_service,
        pricing_map=event_service.events.aggregate_root_album_pricing_by_event_ids([row.event_id]),
    )
