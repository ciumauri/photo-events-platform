"""Testes para repositórios"""

import pytest
from uuid import uuid4, UUID
from datetime import datetime, timedelta

from app.repositories.user_repository import UserRepository
from app.repositories.event_repository import EventRepository
from app.models.user import User, UserRole
from app.models.event import Event, EventStatus


class TestUserRepository:
    """Testes para UserRepository"""

    def test_get_by_id(self, db_session, sample_user):
        """Testa obtenção de usuário por ID"""
        repo = UserRepository(db_session)
        user = repo.get_by_id(sample_user.id)

        assert user is not None
        assert user.id == sample_user.id
        assert user.email == sample_user.email

    def test_get_by_id_not_found(self, db_session):
        """Testa obtenção de usuário inexistente"""
        repo = UserRepository(db_session)
        user = repo.get_by_id(uuid4())

        assert user is None

    def test_get_by_email(self, db_session, sample_user):
        """Testa obtenção de usuário por email"""
        repo = UserRepository(db_session)
        user = repo.get_by_email(sample_user.email)

        assert user is not None
        assert user.email == sample_user.email

    def test_get_by_email_not_found(self, db_session):
        """Testa obtenção de usuário por email inexistente"""
        repo = UserRepository(db_session)
        user = repo.get_by_email("nonexistent@example.com")

        assert user is None

    def test_get_by_slug(self, db_session, sample_photographer):
        """Testa obtenção de usuário por slug (nick para página registraae.com/nick)"""
        repo = UserRepository(db_session)
        user = repo.get_by_slug("photographer")

        assert user is not None
        assert user.slug == sample_photographer.slug
        assert user.email == sample_photographer.email

    def test_get_by_slug_not_found(self, db_session):
        """Testa obtenção de usuário por slug inexistente"""
        repo = UserRepository(db_session)
        user = repo.get_by_slug("nickinexistente")

        assert user is None

    def test_create_user(self, db_session):
        """Testa criação de usuário via repositório"""
        repo = UserRepository(db_session)
        new_user = User(
            id=uuid4(),
            email="newuser@example.com",
            password_hash="hash",
            role=UserRole.CLIENT,
        )
        created = repo.create(new_user)

        assert created.id is not None
        assert created.email == "newuser@example.com"

        # Verificar que foi salvo no banco
        found = repo.get_by_id(created.id)
        assert found is not None
        assert found.email == created.email


class TestEventRepository:
    """Testes para EventRepository"""

    def test_get_by_id(self, db_session, sample_event):
        """Testa obtenção de evento por ID"""
        repo = EventRepository(db_session)
        event = repo.get_by_id(sample_event.id)

        assert event is not None
        assert event.id == sample_event.id
        assert event.name == sample_event.name

    def test_get_by_id_not_found(self, db_session):
        """Testa obtenção de evento inexistente"""
        repo = EventRepository(db_session)
        event = repo.get_by_id(uuid4())

        assert event is None

    def test_get_all(self, db_session, sample_photographer):
        """Testa listagem de todos os eventos"""
        repo = EventRepository(db_session)

        # Criar múltiplos eventos
        event1 = Event(
            id=uuid4(),
            photographer_id=sample_photographer.id,
            name="Event 1",
            date=datetime.now(),
            status=EventStatus.PUBLISHED,
        )
        event2 = Event(
            id=uuid4(),
            photographer_id=sample_photographer.id,
            name="Event 2",
            date=datetime.now(),
            status=EventStatus.PUBLISHED,
        )
        db_session.add_all([event1, event2])
        db_session.commit()

        events = repo.get_all()

        assert len(events) >= 2
        event_names = [e.name for e in events]
        assert "Event 1" in event_names
        assert "Event 2" in event_names

    def test_get_all_with_pagination(self, db_session, sample_photographer):
        """Testa listagem com paginação"""
        repo = EventRepository(db_session)

        # Criar 5 eventos
        events = []
        for i in range(5):
            event = Event(
                id=uuid4(),
                photographer_id=sample_photographer.id,
                name=f"Event {i}",
                date=datetime.now(),
                status=EventStatus.PUBLISHED,
            )
            events.append(event)
        db_session.add_all(events)
        db_session.commit()

        # Testar paginação
        first_page = repo.get_all(skip=0, limit=2)
        assert len(first_page) == 2

        second_page = repo.get_all(skip=2, limit=2)
        assert len(second_page) == 2

    def test_get_by_photographer(self, db_session, sample_photographer):
        """Testa listagem de eventos por fotógrafo"""
        repo = EventRepository(db_session)

        # Criar evento para o fotógrafo
        event = Event(
            id=uuid4(),
            photographer_id=sample_photographer.id,
            name="Photographer Event",
            date=datetime.now(),
            status=EventStatus.PUBLISHED,
        )
        db_session.add(event)
        db_session.commit()

        events = repo.get_by_photographer(sample_photographer.id)

        assert len(events) >= 1
        assert any(e.name == "Photographer Event" for e in events)

    def test_get_published_by_photographer(self, db_session, sample_photographer):
        """Testa listagem apenas de eventos publicados do fotógrafo"""
        repo = EventRepository(db_session)

        event_pub = Event(
            id=uuid4(),
            photographer_id=sample_photographer.id,
            name="Published Event",
            date=datetime.now(),
            status=EventStatus.PUBLISHED,
        )
        event_draft = Event(
            id=uuid4(),
            photographer_id=sample_photographer.id,
            name="Draft Event",
            date=datetime.now(),
            status=EventStatus.DRAFT,
        )
        db_session.add_all([event_pub, event_draft])
        db_session.commit()

        events = repo.get_published_by_photographer(sample_photographer.id)

        assert len(events) >= 1
        assert any(e.name == "Published Event" for e in events)
        assert not any(e.name == "Draft Event" for e in events)

    def test_create_event(self, db_session, sample_photographer):
        """Testa criação de evento via repositório"""
        repo = EventRepository(db_session)
        new_event = Event(
            id=uuid4(),
            photographer_id=sample_photographer.id,
            name="New Event",
            date=datetime.now() + timedelta(days=30),
            status=EventStatus.PUBLISHED,
        )
        created = repo.create(new_event)

        assert created.id is not None
        assert created.name == "New Event"

        # Verificar que foi salvo no banco
        found = repo.get_by_id(created.id)
        assert found is not None
        assert found.name == created.name
