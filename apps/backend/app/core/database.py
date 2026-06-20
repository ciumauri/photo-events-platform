from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base
from sqlalchemy.pool import StaticPool

from app.core.config import settings

_db_url = settings.database_url_normalized
_connect_args = {}
_poolclass = None
if "sqlite" in _db_url.lower():
    # SQLite em memória: uma única conexão para todos (tabelas criadas em create_all visíveis em todas as sessões)
    _connect_args = {"check_same_thread": False}
    _poolclass = StaticPool

_engine_kwargs: dict = {
    "connect_args": _connect_args,
    "poolclass": _poolclass,
    "pool_pre_ping": not (_poolclass == StaticPool),
    "echo": settings.debug,
}
if _poolclass != StaticPool:
    _engine_kwargs["pool_size"] = settings.db_pool_size
    _engine_kwargs["max_overflow"] = settings.db_max_overflow

engine = create_engine(_db_url, **_engine_kwargs)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()


def get_db():
    """Dependency para obter sessão do banco de dados"""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
