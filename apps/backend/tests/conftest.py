"""
Configuração do Pytest para testes.

Para testes que usam banco (db_session, sample_user, etc.), use PostgreSQL:
  - Crie um banco de teste (ex.: photo_events_test) e rode as migrations.
  - Defina DATABASE_URL apontando para esse banco (ex.: export DATABASE_URL=postgresql://user:pass@localhost:5432/photo_events_test).
  - Ou use o mesmo banco do dev; os testes fazem rollback ao final e não deixam dados.
"""

import os
import pytest
from unittest.mock import Mock
from uuid import uuid4
from datetime import datetime, timedelta

# Usar SQLite em memória para testes (evita depender de PostgreSQL local).
# Sobrescreve DATABASE_URL para que Settings() use sqlite ao importar app.
if "TEST_DATABASE_URL" in os.environ:
    os.environ["DATABASE_URL"] = os.environ["TEST_DATABASE_URL"]
else:
    os.environ["DATABASE_URL"] = "sqlite:///:memory:"
os.environ["DEBUG"] = "true"
os.environ["GOOGLE_GEMINI_API_KEY"] = "test-key"


@pytest.fixture
def db_session():
    """Sessão do banco para testes. Faz rollback ao final para não persistir dados.
    Em testes, commit() é substituído por flush() para que o rollback no finally reverta tudo."""
    from app.core.database import SessionLocal, engine, Base
    import app.models  # noqa: F401 - registra todas as tabelas no Base.metadata

    # Com SQLite, criar tabelas na primeira vez
    if "sqlite" in (os.environ.get("DATABASE_URL") or "").lower():
        Base.metadata.create_all(bind=engine)

    session = SessionLocal()
    # Substituir commit por flush para que rollback no finally reverta tudo (isolamento entre testes)
    original_commit = session.commit
    def commit_as_flush():
        session.flush()
    session.commit = commit_as_flush
    try:
        yield session
    finally:
        session.rollback()
        session.close()


@pytest.fixture
def sample_user(db_session):
    """Usuário de teste persistido na sessão (role CLIENT)."""
    from app.models.user import User, UserRole

    user = User(
        id=uuid4(),
        email="client@example.com",
        password_hash="hashed",
        role=UserRole.CLIENT,
    )
    db_session.add(user)
    db_session.flush()
    return user


@pytest.fixture
def sample_photographer(db_session):
    """Fotógrafo de teste persistido na sessão (slug 'photographer')."""
    from app.models.user import User, UserRole

    user = User(
        id=uuid4(),
        email="photographer@example.com",
        password_hash="hashed",
        role=UserRole.PHOTOGRAPHER,
        slug="photographer",
    )
    db_session.add(user)
    db_session.flush()
    return user


@pytest.fixture
def sample_admin(db_session):
    """Administrador de teste persistido na sessão (role ADMIN)."""
    from app.models.user import User, UserRole

    user = User(
        id=uuid4(),
        email="admin@example.com",
        password_hash="hashed",
        role=UserRole.ADMIN,
        slug="admin",
    )
    db_session.add(user)
    db_session.flush()
    return user


@pytest.fixture
def sample_admin_token(sample_admin):
    """Token JWT para sample_admin."""
    from app.core.auth import create_access_token

    return create_access_token({
        "sub": str(sample_admin.id),
        "email": sample_admin.email,
        "role": sample_admin.role.value,
    })


@pytest.fixture
def sample_photographer_token(sample_photographer):
    """Token JWT para sample_photographer."""
    from app.core.auth import create_access_token

    return create_access_token({
        "sub": str(sample_photographer.id),
        "email": sample_photographer.email,
        "role": sample_photographer.role.value,
    })


@pytest.fixture
def sample_album(db_session, sample_photographer):
    """Álbum de teste persistido na sessão."""
    from app.models.album import Album, AlbumStatus

    album = Album(
        id=uuid4(),
        photographer_id=sample_photographer.id,
        name="Test Album",
        date=datetime.now() + timedelta(days=30),
        status=AlbumStatus.PUBLISHED,
        price_per_photo=10.0,
        visible_in_public_list=True,
    )
    db_session.add(album)
    db_session.flush()
    return album


@pytest.fixture
def sample_photo(db_session, sample_album):
    """Foto de teste persistida na sessão."""
    from app.models.photo import Photo

    photo = Photo(
        id=uuid4(),
        album_id=sample_album.id,
        original_path="s3://bucket/original.jpg",
        watermark_path="s3://bucket/watermark.jpg",
    )
    db_session.add(photo)
    db_session.flush()
    return photo


@pytest.fixture
def client(db_session):
    """TestClient do FastAPI com get_db sobrescrito para usar db_session."""
    from fastapi.testclient import TestClient
    from app.main import app
    from app.core.database import get_db

    def override_get_db():
        yield db_session

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


@pytest.fixture
def auth_token(sample_user):
    """Token JWT para sample_user."""
    from app.core.auth import create_access_token

    return create_access_token({
        "sub": str(sample_user.id),
        "email": sample_user.email,
        "role": sample_user.role.value,
    })


# Fixtures antigas (mocks) mantidas para compatibilidade
@pytest.fixture
def test_user():
    """Usuário de teste (mock)."""
    user = Mock()
    user.id = "test-user-id"
    user.email = "test@example.com"
    user.role = "PHOTOGRAPHER"
    user.is_blocked = False
    return user


@pytest.fixture
def test_photo():
    """Foto de teste (mock)."""
    photo = Mock()
    photo.id = "test-photo-id"
    photo.album_id = "test-album-id"
    photo.original_path = "/photos/original/test.jpg"
    photo.watermark_path = "/photos/watermark/test.jpg"
    return photo


@pytest.fixture
def test_album():
    """Álbum de teste (mock)."""
    album = Mock()
    album.id = "test-album-id"
    album.photographer_id = "test-user-id"
    album.name = "Test Album"
    album.status = "PUBLISHED"
    return album


@pytest.fixture(autouse=True)
def _mock_gateway_checkout_verification(monkeypatch):
    """Pedidos em teste não consultam MP/Stripe reais; comprovativos vêm de mocks noutros testes se necessário."""
    from unittest.mock import Mock

    monkeypatch.setattr(
        "app.services.order_service.ensure_gateway_before_order_creates_paid",
        Mock(return_value=None),
    )
