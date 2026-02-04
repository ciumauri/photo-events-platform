"""
Tipos de coluna compatíveis com SQLite e PostgreSQL para testes e desenvolvimento.
Quando DATABASE_URL usa sqlite, os tipos são renderizados de forma compatível.
"""

from sqlalchemy import String, Enum as SAEnum
from sqlalchemy.types import TypeDecorator, CHAR
from sqlalchemy.dialects.postgresql import UUID as PG_UUID, ENUM as PG_ENUM
import uuid

# Importar settings aqui pode causar import circular se database.py importar db_compat
# Por isso verificamos o env diretamente
def _is_sqlite():
    import os
    url = os.environ.get("DATABASE_URL", "") or ""
    return "sqlite" in url.lower()


class CompatUUID(TypeDecorator):
    """UUID que usa CHAR(36) no SQLite e postgresql.UUID no PostgreSQL."""
    impl = CHAR(36)
    cache_ok = True

    def load_dialect_impl(self, dialect):
        if dialect.name == "postgresql":
            return dialect.type_descriptor(PG_UUID(as_uuid=True))
        return dialect.type_descriptor(CHAR(36))

    def process_bind_param(self, value, dialect):
        if value is None:
            return None
        if dialect.name == "postgresql":
            return value
        return str(value) if isinstance(value, uuid.UUID) else value

    def process_result_value(self, value, dialect):
        if value is None:
            return None
        if isinstance(value, uuid.UUID):
            return value
        return uuid.UUID(value)


def uuid_column(**kwargs):
    """Retorna coluna UUID compatível com SQLite e PostgreSQL."""
    from sqlalchemy import Column
    if _is_sqlite():
        return Column(CompatUUID(), **kwargs)
    return Column(PG_UUID(as_uuid=True), **kwargs)


def enum_column(enum_class, postgresql_name=None, create_type=True, **kwargs):
    """Retorna coluna Enum: no SQLite usa String; no PostgreSQL usa ENUM nativo."""
    from sqlalchemy import Column
    if _is_sqlite():
        return Column(String(50), **kwargs)
    return Column(
        PG_ENUM(enum_class, name=postgresql_name or enum_class.__name__.lower(), create_type=create_type),
        **kwargs
    )
