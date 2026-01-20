"""Configuração e fixtures para testes"""

# IMPORTANTE: Fazer patch do UUID ANTES de importar os modelos
import sqlalchemy.dialects.postgresql
from sqlalchemy import String, TypeDecorator
from uuid import UUID

# Tipo UUID compatível com SQLite
class GUID(TypeDecorator):
    """UUID compatível com SQLite e PostgreSQL"""
    impl = String
    cache_ok = True

    def load_dialect_impl(self, dialect):
        if dialect.name == 'postgresql':
            from sqlalchemy.dialects.postgresql import UUID as PostgresUUID
            return dialect.type_descriptor(PostgresUUID())
        else:
            return dialect.type_descriptor(String(36))

    def process_bind_param(self, value, dialect):
        if value is None:
            return value
        elif dialect.name == 'postgresql':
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
        if dialect.name == 'postgresql':
            from sqlalchemy.dialects.postgresql import BYTEA as PostgresBYTEA
            return dialect.type_descriptor(PostgresBYTEA())
        else:
            from sqlalchemy import LargeBinary
            return dialect.type_descriptor(LargeBinary())


# Monkey patch: substituir UUID e BYTEA do PostgreSQL por tipos compatíveis com SQLite
original_uuid = sqlalchemy.dialects.postgresql.UUID
original_bytea = sqlalchemy.dialects.postgresql.BYTEA

# Criar classes que funcionam como as originais mas retornam tipos compatíveis
class PatchedUUID:
    """Classe que substitui UUID do PostgreSQL"""
    def __init__(self, *args, **kwargs):
        self.args = args
        self.kwargs = kwargs
    
    def __call__(self, *args, **kwargs):
        return GUID()

# Fazer PatchedUUID se comportar como uma classe
PatchedUUID.__new__ = lambda cls, *args, **kwargs: GUID()

class PatchedBYTEA:
    """Classe que substitui BYTEA do PostgreSQL"""
    def __init__(self, *args, **kwargs):
        self.args = args
        self.kwargs = kwargs
    
    def __call__(self, *args, **kwargs):
        return CompatibleBYTEA()

# Fazer PatchedBYTEA se comportar como uma classe
PatchedBYTEA.__new__ = lambda cls, *args, **kwargs: CompatibleBYTEA()

sqlalchemy.dialects.postgresql.UUID = PatchedUUID
sqlalchemy.dialects.postgresql.BYTEA = PatchedBYTEA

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
from app.models.event import Event, EventStatus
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
    """Cria um fotógrafo de exemplo"""
    photographer = User(
        id=uuid4(),
        email="photographer@example.com",
        password_hash="hashed_password",
        role=UserRole.PHOTOGRAPHER,
    )
    db_session.add(photographer)
    db_session.commit()
    db_session.refresh(photographer)
    return photographer


@pytest.fixture
def sample_event(db_session: Session, sample_photographer: User) -> Event:
    """Cria um evento de exemplo"""
    event = Event(
        id=uuid4(),
        photographer_id=sample_photographer.id,
        name="Test Event",
        date=datetime.now() + timedelta(days=30),
        status=EventStatus.PUBLISHED,
    )
    db_session.add(event)
    db_session.commit()
    db_session.refresh(event)
    return event


@pytest.fixture
def sample_photo(db_session: Session, sample_event: Event) -> Photo:
    """Cria uma foto de exemplo"""
    photo = Photo(
        id=uuid4(),
        event_id=sample_event.id,
        original_path="s3://bucket/original.jpg",
        watermark_path="s3://bucket/watermark.jpg",
    )
    db_session.add(photo)
    db_session.commit()
    db_session.refresh(photo)
    return photo
