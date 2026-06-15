"""Testes do serviço de membros/colaboração em álbuns."""

from datetime import datetime, timedelta
from uuid import uuid4

from app.models.album import Album, AlbumStatus
from app.models.event import Event
from app.models.event_member import EventMember
from app.models.user import User, UserRole
from app.services.album_member_service import AlbumMemberService


def test_list_collaborating_albums_includes_event_member_albums(db_session, sample_photographer):
    organizer = User(
        id=uuid4(),
        email="organizer@example.com",
        password_hash="hashed",
        role=UserRole.PHOTOGRAPHER,
        slug="organizer",
    )
    db_session.add(organizer)
    db_session.flush()

    event = Event(
        id=uuid4(),
        organizer_id=organizer.id,
        name="São João 2026",
        start_date=datetime.now() + timedelta(days=10),
        status=AlbumStatus.PUBLISHED,
        accepts_enrollments=True,
    )
    db_session.add(event)
    db_session.flush()

    album = Album(
        id=uuid4(),
        event_id=event.id,
        photographer_id=organizer.id,
        name="São Gonçalo",
        date=datetime.now() + timedelta(days=10),
        status=AlbumStatus.DRAFT,
        allows_subalbums=True,
        price_per_photo=13.90,
    )
    db_session.add(album)
    db_session.flush()

    folder = Album(
        id=uuid4(),
        event_id=event.id,
        photographer_id=organizer.id,
        name="dia 1",
        date=datetime.now() + timedelta(days=10),
        status=AlbumStatus.DRAFT,
        parent_album_id=album.id,
        allows_subalbums=False,
        price_per_photo=13.90,
    )
    db_session.add(folder)
    db_session.flush()

    db_session.add(
        EventMember(
            event_id=event.id,
            user_id=sample_photographer.id,
            invited_by=organizer.id,
        )
    )
    db_session.flush()

    service = AlbumMemberService(db_session)
    result = service.list_collaborating_albums(sample_photographer.id)

    ids = {a.id for a in result}
    assert album.id in ids
    assert folder.id in ids


def test_generic_invitation_link_reusable_by_multiple_photographers(db_session, sample_photographer):
    organizer = User(
        id=uuid4(),
        email="organizer@example.com",
        password_hash="hashed",
        role=UserRole.PHOTOGRAPHER,
        slug="organizer",
    )
    other = User(
        id=uuid4(),
        email="other@example.com",
        password_hash="hashed",
        role=UserRole.PHOTOGRAPHER,
        slug="other",
    )
    db_session.add_all([organizer, other])
    db_session.flush()

    album = Album(
        id=uuid4(),
        photographer_id=organizer.id,
        name="Evento teste",
        date=datetime.now() + timedelta(days=5),
        status=AlbumStatus.PUBLISHED,
    )
    db_session.add(album)
    db_session.flush()

    service = AlbumMemberService(db_session)
    invitation = service.create_invitation(album.id, organizer)

    service.accept_invitation(invitation.token, sample_photographer)
    preview = service.get_invitation_preview(invitation.token)
    assert preview.token == invitation.token

    service.accept_invitation(invitation.token, other)
    assert service.members.is_member(album.id, sample_photographer.id)
    assert service.members.is_member(album.id, other.id)
    assert invitation.accepted_at is None


def test_email_invitation_link_single_use(db_session, sample_photographer):
    organizer = User(
        id=uuid4(),
        email="organizer@example.com",
        password_hash="hashed",
        role=UserRole.PHOTOGRAPHER,
        slug="organizer",
    )
    db_session.add(organizer)
    db_session.flush()

    album = Album(
        id=uuid4(),
        photographer_id=organizer.id,
        name="Álbum privado",
        date=datetime.now() + timedelta(days=5),
        status=AlbumStatus.PUBLISHED,
    )
    db_session.add(album)
    db_session.flush()

    service = AlbumMemberService(db_session)
    invitation = service.create_invitation(
        album.id, organizer, email=sample_photographer.email
    )

    service.accept_invitation(invitation.token, sample_photographer)

    try:
        service.get_invitation_preview(invitation.token)
        assert False, "Convite com e-mail deveria estar esgotado"
    except ValueError as exc:
        assert "utilizado" in str(exc).lower()
