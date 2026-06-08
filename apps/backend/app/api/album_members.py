from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from uuid import UUID

from app.core.database import get_db
from app.api.dependencies import get_current_user, require_role
from app.models.user import User
from app.services.album_member_service import AlbumMemberService
from app.schemas.album_member import (
    AlbumMemberCreate,
    AlbumMemberResponse,
    AlbumInvitationCreate,
    AlbumInvitationResponse,
    AlbumInvitationPreview,
)

router = APIRouter(prefix="/api/albums", tags=["album-members"])
invitations_router = APIRouter(prefix="/api/album-invitations", tags=["album-invitations"])


def _member_response(member) -> AlbumMemberResponse:
    return AlbumMemberResponse(
        id=member.id,
        album_id=member.album_id,
        user_id=member.user_id,
        email=member.user.email if member.user else "",
        invited_by=member.invited_by,
        created_at=member.created_at,
    )


def _invitation_response(invitation) -> AlbumInvitationResponse:
    return AlbumInvitationResponse(
        id=invitation.id,
        album_id=invitation.album_id,
        token=invitation.token,
        email=invitation.email,
        expires_at=invitation.expires_at,
        accepted_at=invitation.accepted_at,
        created_at=invitation.created_at,
        invite_path=f"/convite/{invitation.token}",
    )


@router.get("/{album_id}/members", response_model=list[AlbumMemberResponse])
def list_album_members(
    album_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["PHOTOGRAPHER", "ADMIN"])),
):
    service = AlbumMemberService(db)
    try:
        members = service.list_members(album_id, current_user)
    except ValueError as e:
        raise HTTPException(status_code=403, detail=str(e))
    return [_member_response(m) for m in members]


@router.post("/{album_id}/members", response_model=AlbumMemberResponse, status_code=201)
def add_album_member(
    album_id: UUID,
    body: AlbumMemberCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["PHOTOGRAPHER", "ADMIN"])),
):
    service = AlbumMemberService(db)
    try:
        member = service.add_member_by_email(album_id, body.email, current_user)
        member = service.members.get_membership(album_id, member.user_id)
        if not member:
            raise HTTPException(status_code=500, detail="Erro ao carregar membro criado")
    except ValueError as e:
        msg = str(e)
        code = 404 if "não encontrado" in msg.lower() and "cadastr" in msg.lower() else 400
        if "não pertence" in msg.lower():
            code = 403
        raise HTTPException(status_code=code, detail=msg)
    return _member_response(member)


@router.delete("/{album_id}/members/{user_id}", status_code=204)
def remove_album_member(
    album_id: UUID,
    user_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["PHOTOGRAPHER", "ADMIN"])),
):
    service = AlbumMemberService(db)
    try:
        service.remove_member(album_id, user_id, current_user)
    except ValueError as e:
        msg = str(e)
        code = 404 if "não encontrado" in msg.lower() else 403
        raise HTTPException(status_code=code, detail=msg)
    return None


@router.get("/{album_id}/invitations", response_model=list[AlbumInvitationResponse])
def list_album_invitations(
    album_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["PHOTOGRAPHER", "ADMIN"])),
):
    service = AlbumMemberService(db)
    try:
        invitations = service.list_invitations(album_id, current_user)
    except ValueError as e:
        raise HTTPException(status_code=403, detail=str(e))
    return [_invitation_response(i) for i in invitations]


@router.post("/{album_id}/invitations", response_model=AlbumInvitationResponse, status_code=201)
def create_album_invitation(
    album_id: UUID,
    body: AlbumInvitationCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["PHOTOGRAPHER", "ADMIN"])),
):
    service = AlbumMemberService(db)
    try:
        invitation = service.create_invitation(
            album_id,
            current_user,
            email=body.email,
            expires_in_days=body.expires_in_days,
        )
    except ValueError as e:
        msg = str(e)
        code = 403 if "não pertence" in msg.lower() else 400
        raise HTTPException(status_code=code, detail=msg)
    return _invitation_response(invitation)


@invitations_router.get("/{token}", response_model=AlbumInvitationPreview)
def preview_invitation(token: str, db: Session = Depends(get_db)):
    service = AlbumMemberService(db)
    try:
        invitation = service.get_invitation_preview(token)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    album = invitation.album
    return AlbumInvitationPreview(
        album_id=album.id,
        album_name=album.name,
        album_date=album.date,
        album_location=album.location,
        email_restricted=bool(invitation.email),
        expires_at=invitation.expires_at,
    )


@invitations_router.post("/{token}/accept")
def accept_invitation(
    token: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["PHOTOGRAPHER", "ADMIN"])),
):
    service = AlbumMemberService(db)
    try:
        album = service.accept_invitation(token, current_user)
    except ValueError as e:
        msg = str(e)
        code = 403 if "e-mail" in msg.lower() else 400
        if "não encontrado" in msg.lower() or "expirou" in msg.lower() or "utilizado" in msg.lower():
            code = 404
        raise HTTPException(status_code=code, detail=msg)
    return {"album_id": str(album.id), "message": "Convite aceito. Você já pode enviar fotos."}
