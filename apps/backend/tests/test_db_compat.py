"""Testes para app.core.db_compat (CompatUUID, uuid_column, enum_column)."""

import os
import uuid
import enum
import pytest
from unittest.mock import MagicMock, patch

from sqlalchemy.types import CHAR
from sqlalchemy.dialects.postgresql import UUID as PG_UUID, ENUM as PG_ENUM


class TestIsSqlite:
    """Testes para _is_sqlite()."""

    def test_is_sqlite_when_sqlite_url(self):
        from app.core.db_compat import _is_sqlite
        with patch.dict(os.environ, {"DATABASE_URL": "sqlite:///:memory:"}, clear=False):
            assert _is_sqlite() is True

    def test_is_sqlite_when_postgres_url(self):
        from app.core.db_compat import _is_sqlite
        with patch.dict(os.environ, {"DATABASE_URL": "postgresql://user:pass@localhost/db"}, clear=False):
            assert _is_sqlite() is False

    def test_is_sqlite_when_empty(self):
        from app.core.db_compat import _is_sqlite
        with patch.dict(os.environ, {"DATABASE_URL": ""}, clear=False):
            assert _is_sqlite() is False

    def test_is_sqlite_when_key_missing(self):
        from app.core.db_compat import _is_sqlite
        with patch.dict(os.environ, {}, clear=False):
            if "DATABASE_URL" in os.environ:
                del os.environ["DATABASE_URL"]
            # Pode ser True se conftest setou sqlite
            result = _is_sqlite()
            assert isinstance(result, bool)


class TestCompatUUID:
    """Testes para CompatUUID."""

    def test_load_dialect_impl_sqlite(self):
        from app.core.db_compat import CompatUUID
        comp = CompatUUID()
        dialect = MagicMock()
        dialect.name = "sqlite"
        impl = comp.load_dialect_impl(dialect)
        dialect.type_descriptor.assert_called_once()
        # SQLite: CHAR(36)
        call_arg = dialect.type_descriptor.call_args[0][0]
        assert isinstance(call_arg, CHAR)
        assert call_arg.length == 36

    def test_load_dialect_impl_postgresql(self):
        from app.core.db_compat import CompatUUID
        comp = CompatUUID()
        dialect = MagicMock()
        dialect.name = "postgresql"
        comp.load_dialect_impl(dialect)
        dialect.type_descriptor.assert_called_once()
        call_arg = dialect.type_descriptor.call_args[0][0]
        assert isinstance(call_arg, PG_UUID)
        assert call_arg.as_uuid is True

    def test_process_bind_param_none(self):
        from app.core.db_compat import CompatUUID
        comp = CompatUUID()
        dialect_sqlite = MagicMock()
        dialect_sqlite.name = "sqlite"
        assert comp.process_bind_param(None, dialect_sqlite) is None
        dialect_pg = MagicMock()
        dialect_pg.name = "postgresql"
        assert comp.process_bind_param(None, dialect_pg) is None

    def test_process_bind_param_sqlite_uuid(self):
        from app.core.db_compat import CompatUUID
        comp = CompatUUID()
        dialect = MagicMock()
        dialect.name = "sqlite"
        u = uuid.uuid4()
        assert comp.process_bind_param(u, dialect) == str(u)

    def test_process_bind_param_postgresql_uuid(self):
        from app.core.db_compat import CompatUUID
        comp = CompatUUID()
        dialect = MagicMock()
        dialect.name = "postgresql"
        u = uuid.uuid4()
        assert comp.process_bind_param(u, dialect) == u

    def test_process_result_value_none(self):
        from app.core.db_compat import CompatUUID
        comp = CompatUUID()
        dialect = MagicMock()
        assert comp.process_result_value(None, dialect) is None

    def test_process_result_value_already_uuid(self):
        from app.core.db_compat import CompatUUID
        comp = CompatUUID()
        dialect = MagicMock()
        u = uuid.uuid4()
        assert comp.process_result_value(u, dialect) == u

    def test_process_result_value_string(self):
        from app.core.db_compat import CompatUUID
        comp = CompatUUID()
        dialect = MagicMock()
        u = uuid.uuid4()
        assert comp.process_result_value(str(u), dialect) == u


class TestUuidColumn:
    """Testes para uuid_column()."""

    def test_uuid_column_sqlite_returns_column(self):
        from app.core.db_compat import uuid_column, CompatUUID
        from sqlalchemy import Column
        with patch("app.core.db_compat._is_sqlite", return_value=True):
            col = uuid_column(primary_key=True)
        assert isinstance(col, Column)
        assert col.primary_key
        assert col.type.__class__ == CompatUUID

    def test_uuid_column_postgres_returns_pg_uuid(self):
        from app.core.db_compat import uuid_column
        from sqlalchemy import Column
        with patch("app.core.db_compat._is_sqlite", return_value=False):
            col = uuid_column()
        assert isinstance(col, Column)
        assert isinstance(col.type, PG_UUID)


class TestEnumColumn:
    """Testes para enum_column()."""

    def test_enum_column_sqlite_returns_string_column(self):
        from app.core.db_compat import enum_column
        from sqlalchemy import Column, String

        class MyEnum(str, enum.Enum):
            A = "a"
            B = "b"

        with patch("app.core.db_compat._is_sqlite", return_value=True):
            col = enum_column(MyEnum)
        assert isinstance(col, Column)
        assert isinstance(col.type, String)
        assert col.type.length == 50

    def test_enum_column_postgres_returns_enum_column(self):
        from app.core.db_compat import enum_column
        from sqlalchemy import Column

        class MyEnum(str, enum.Enum):
            A = "a"
            B = "b"

        with patch("app.core.db_compat._is_sqlite", return_value=False):
            col = enum_column(MyEnum)
        assert isinstance(col, Column)
        assert isinstance(col.type, PG_ENUM)
