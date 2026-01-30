"""Configuração e fixtures para testes"""

# IMPORTANTE: Fazer patch do UUID e BYTEA ANTES de importar os modelos
import sqlalchemy.dialects.postgresql
from sqlalchemy import String, TypeDecorator
from uuid import UUID


# Tipo UUID compatível com SQLite
class GUID(TypeDecorator):
    """UUID compatível com SQLite e PostgreSQL"""

    impl = String
    cache_ok = True

    def __init__(self, *args, **kwargs):
        # Ignorar argumentos como as_uuid=True que são específicos do PostgreSQL
        super().__init__()

    def load_dialect_impl(self, dialect):
        if dialect.name == "postgresql":
            from sqlalchemy.dialects.postgresql import UUID as PostgresUUID

            return dialect.type_descriptor(PostgresUUID())
        else:
            return dialect.type_descriptor(String(36))

    def process_bind_param(self, value, dialect):
        if value is None:
            return value
        elif dialect.name == "postgresql":
            return str(value)
        else:
            if not isinstance(value, UUID):
                return str(value)
            return str(value)

    def process_result_value(self, value, dialect):
        if value is None:
            return value
        else:
            if not isinstance(value, UUID):
                return UUID(value)
            return value


# Tipo BYTEA compatível com SQLite
class CompatibleBYTEA(TypeDecorator):
    """BYTEA compatível com SQLite e PostgreSQL"""

    from sqlalchemy import LargeBinary

    impl = LargeBinary
    cache_ok = True

    def load_dialect_impl(self, dialect):
        if dialect.name == "postgresql":
            from sqlalchemy.dialects.postgresql import BYTEA as PostgresBYTEA

            return dialect.type_descriptor(PostgresBYTEA())
        else:
            from sqlalchemy import LargeBinary

            return dialect.type_descriptor(LargeBinary())


# Monkey patch: substituir UUID e BYTEA do PostgreSQL
original_uuid = sqlalchemy.dialects.postgresql.UUID
original_bytea = sqlalchemy.dialects.postgresql.BYTEA

# Substituir diretamente - as classes GUID e CompatibleBYTEA já funcionam
sqlalchemy.dialects.postgresql.UUID = GUID
sqlalchemy.dialects.postgresql.BYTEA = CompatibleBYTEA

# Mock face_recognition antes de importar qualquer módulo que o use
import sys
from unittest.mock import MagicMock

if "face_recognition" not in sys.modules:
    sys.modules["face_recognition"] = MagicMock()

# AGORA podemos importar os modelos
import pytest
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker, Session
from sqlalchemy.pool import StaticPool
from fastapi.testclient import TestClient
from uuid import uuid4
from datetime import datetime, timedelta

from app.core.database import Base, get_db
from app.main import app
from app.models.user import User, UserRole
from app.models.album import Album, AlbumStatus
from app.models.photo import Photo


# Banco de dados de teste em memória
SQLALCHEMY_DATABASE_URL = "sqlite:///:memory:"

engine = create_engine(
    SQLALCHEMY_DATABASE_URL,
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)


# Converter UUID para String no SQLite
@event.listens_for(engine, "connect")
def set_sqlite_pragma(dbapi_conn, connection_record):
    """Configura SQLite para suportar foreign keys"""
    cursor = dbapi_conn.cursor()
    cursor.execute("PRAGMA foreign_keys=ON")
    cursor.close()


TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


@pytest.fixture(scope="function")
def db_session():
    """Cria uma sessão de banco de dados para cada teste"""
    Base.metadata.create_all(bind=engine)
    session = TestingSessionLocal()
    try:
        yield session
    finally:
        session.close()
        Base.metadata.drop_all(bind=engine)
        # Restaurar tipos originais após os testes
        sqlalchemy.dialects.postgresql.UUID = original_uuid
        sqlalchemy.dialects.postgresql.BYTEA = original_bytea


@pytest.fixture(scope="function")
def client(db_session: Session):
    """Cria um cliente de teste do FastAPI"""

    def override_get_db():
        try:
            yield db_session
        finally:
            pass

    app.dependency_overrides[get_db] = override_get_db
    yield TestClient(app)
    app.dependency_overrides.clear()


@pytest.fixture
def sample_user(db_session: Session) -> User:
    """Cria um usuário de exemplo"""
    user = User(
        id=uuid4(),
        email="test@example.com",
        password_hash="hashed_password",
        role=UserRole.CLIENT,
    )
    db_session.add(user)
    db_session.commit()
    db_session.refresh(user)
    return user


@pytest.fixture
def sample_photographer(db_session: Session) -> User:
    """Cria um fotógrafo de exemplo (slug = nick para página registraae.com/nick)"""
    photographer = User(
        id=uuid4(),
        email="photographer@example.com",
        password_hash="hashed_password",
        role=UserRole.PHOTOGRAPHER,
        slug="photographer",
    )
    db_session.add(photographer)
    db_session.commit()
    db_session.refresh(photographer)
    return photographer


@pytest.fixture
def sample_album(db_session: Session, sample_photographer: User) -> Album:
    """Cria um álbum de exemplo"""
    album = Album(
        id=uuid4(),
        photographer_id=sample_photographer.id,
        name="Test Album",
        date=datetime.now() + timedelta(days=30),
        status=AlbumStatus.PUBLISHED,
    )
    db_session.add(album)
    db_session.commit()
    db_session.refresh(album)
    return album


@pytest.fixture
def sample_photo(db_session: Session, sample_album: Album) -> Photo:
    """Cria uma foto de exemplo"""
    photo = Photo(
        id=uuid4(),
        album_id=sample_album.id,
        original_path="s3://bucket/original.jpg",
        watermark_path="s3://bucket/watermark.jpg",
    )
    db_session.add(photo)
    db_session.commit()
    db_session.refresh(photo)
    return photo


@pytest.fixture
def sample_photographer_token(sample_photographer: User) -> str:
    """Cria um token de acesso para o fotógrafo de exemplo"""
    from app.core.auth import create_access_token

    return create_access_token({"sub": str(sample_photographer.id)})


@pytest.fixture
def sample_admin(db_session: Session) -> User:
    """Cria um usuário administrador de exemplo"""
    admin_user = User(
        id=uuid4(),
        email="admin@example.com",
        password_hash="hashed_password",
        role=UserRole.ADMIN,
    )
    db_session.add(admin_user)
    db_session.commit()
    db_session.refresh(admin_user)
    return admin_user


@pytest.fixture
def sample_admin_token(sample_admin: User) -> str:
    """Cria um token de acesso para o admin de exemplo"""
    from app.core.auth import create_access_token

    return create_access_token({"sub": str(sample_admin.id)})


@pytest.fixture
def sample_event(sample_album: Album) -> Album:
    """Alias para sample_album para compatibilidade com testes antigos"""
    return sample_album
