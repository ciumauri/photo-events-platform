"""Testes para serviços"""

import pytest
from uuid import uuid4
from datetime import datetime, timedelta

from app.services.event_service import EventService
from app.schemas.event import EventCreate
from app.models.event import Event, EventStatus


class TestEventService:
    """Testes para EventService"""

    def test_get_event(self, db_session, sample_event):
        """Testa obtenção de evento"""
        service = EventService(db_session)
        event = service.get_event(sample_event.id)

        assert event is not None
        assert event.id == sample_event.id
        assert event.name == sample_event.name

    def test_get_event_not_found(self, db_session):
        """Testa obtenção de evento inexistente"""
        service = EventService(db_session)
        event = service.get_event(uuid4())

        assert event is None

    def test_list_events(self, db_session, sample_photographer):
        """Testa listagem de eventos"""
        service = EventService(db_session)

        # Criar eventos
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

        events = service.list_events()

        assert len(events) >= 2
        event_names = [e.name for e in events]
        assert "Event 1" in event_names
        assert "Event 2" in event_names

    def test_list_events_with_pagination(self, db_session, sample_photographer):
        """Testa listagem com paginação"""
        service = EventService(db_session)

        # Criar 5 eventos
        for i in range(5):
            event = Event(
                id=uuid4(),
                photographer_id=sample_photographer.id,
                name=f"Event {i}",
                date=datetime.now(),
                status=EventStatus.PUBLISHED,
            )
            db_session.add(event)
        db_session.commit()

        # Testar paginação
        first_page = service.list_events(skip=0, limit=2)
        assert len(first_page) == 2

        second_page = service.list_events(skip=2, limit=2)
        assert len(second_page) == 2

    def test_create_event(self, db_session, sample_photographer):
        """Testa criação de evento"""
        service = EventService(db_session)

        event_data = EventCreate(
            name="New Service Event",
            date=datetime.now() + timedelta(days=30),
            status=EventStatus.PUBLISHED,
        )

        created = service.create_event(event_data, sample_photographer.id)

        assert created.id is not None
        assert created.name == "New Service Event"
        assert created.photographer_id == sample_photographer.id
        assert created.status == EventStatus.PUBLISHED

        # Verificar que foi salvo
        found = service.get_event(created.id)
        assert found is not None
        assert found.name == created.name

    def test_update_event_success(self, db_session, sample_photographer):
        """Testa atualização de evento com sucesso"""
        service = EventService(db_session)
        
        # Criar evento
        event = Event(
            id=uuid4(),
            photographer_id=sample_photographer.id,
            name="Original Event",
            date=datetime.now(),
            status=EventStatus.PUBLISHED,
            location="Original Location",
        )
        db_session.add(event)
        db_session.commit()
        
        # Atualizar evento
        from app.schemas.event import EventUpdate
        update_data = EventUpdate(
            name="Updated Event",
            location="Updated Location",
        )
        
        updated = service.update_event(event.id, update_data, sample_photographer.id)
        
        assert updated.name == "Updated Event"
        assert updated.location == "Updated Location"
        assert updated.id == event.id
        
        # Verificar que foi salvo
        found = service.get_event(event.id)
        assert found.name == "Updated Event"
        assert found.location == "Updated Location"

    def test_update_event_not_found(self, db_session, sample_photographer):
        """Testa atualização de evento inexistente"""
        service = EventService(db_session)
        
        from app.schemas.event import EventUpdate
        update_data = EventUpdate(name="Updated Event")
        
        with pytest.raises(ValueError, match="Evento não encontrado"):
            service.update_event(uuid4(), update_data, sample_photographer.id)

    def test_update_event_not_owner(self, db_session, sample_photographer):
        """Testa atualização de evento por fotógrafo que não é dono"""
        service = EventService(db_session)
        
        # Criar outro fotógrafo
        from app.models.user import User, UserRole
        other_photographer = User(
            id=uuid4(),
            email="other@example.com",
            password_hash="hashed",
            role=UserRole.PHOTOGRAPHER,
        )
        db_session.add(other_photographer)
        db_session.commit()
        
        # Criar evento com sample_photographer
        event = Event(
            id=uuid4(),
            photographer_id=sample_photographer.id,
            name="Original Event",
            date=datetime.now(),
            status=EventStatus.PUBLISHED,
        )
        db_session.add(event)
        db_session.commit()
        
        # Tentar atualizar com outro fotógrafo
        from app.schemas.event import EventUpdate
        update_data = EventUpdate(name="Updated Event")
        
        with pytest.raises(ValueError, match="Evento não pertence ao fotógrafo"):
            service.update_event(event.id, update_data, other_photographer.id)

    def test_update_event_partial_update(self, db_session, sample_photographer):
        """Testa atualização parcial de evento (apenas alguns campos)"""
        service = EventService(db_session)
        
        # Criar evento
        event = Event(
            id=uuid4(),
            photographer_id=sample_photographer.id,
            name="Original Event",
            date=datetime.now(),
            status=EventStatus.PUBLISHED,
            location="Original Location",
            cover_image="original.jpg",
        )
        db_session.add(event)
        db_session.commit()
        
        # Atualizar apenas o nome
        from app.schemas.event import EventUpdate
        update_data = EventUpdate(name="Updated Name")
        
        updated = service.update_event(event.id, update_data, sample_photographer.id)
        
        assert updated.name == "Updated Name"
        assert updated.location == "Original Location"  # Não alterado
        assert updated.cover_image == "original.jpg"  # Não alterado
