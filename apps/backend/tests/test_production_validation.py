"""Validação de configuração em produção."""

from types import SimpleNamespace

import pytest

from app.core.production_validation import validate_production_startup


def test_validate_production_accepts_valid_settings():
    s = SimpleNamespace(
        environment="production",
        secret_key="a-very-long-secret-key-not-default",
        debug=False,
        trusted_hosts="api.example.com,.example.com",
        expose_api_docs=False,
    )
    validate_production_startup(s)


def test_validate_production_rejects_default_secret():
    s = SimpleNamespace(
        environment="production",
        secret_key="your-secret-key-change-in-production",
        debug=False,
        trusted_hosts="api.example.com",
        expose_api_docs=False,
    )
    with pytest.raises(RuntimeError, match="SECRET_KEY"):
        validate_production_startup(s)


def test_validate_production_rejects_wildcard_hosts():
    s = SimpleNamespace(
        environment="production",
        secret_key="a-very-long-secret-key-not-default",
        debug=False,
        trusted_hosts="*",
        expose_api_docs=False,
    )
    with pytest.raises(RuntimeError, match="TRUSTED_HOSTS"):
        validate_production_startup(s)


def test_validate_skipped_when_not_production():
    s = SimpleNamespace(
        environment="development",
        secret_key="your-secret-key-change-in-production",
        debug=True,
        trusted_hosts="*",
        expose_api_docs=True,
    )
    validate_production_startup(s)
