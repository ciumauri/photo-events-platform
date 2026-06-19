"""Validação de configuração obrigatória ao subir em ambiente de produção."""

from __future__ import annotations

import logging
from typing import Any

logger = logging.getLogger(__name__)

_DEFAULT_SECRET = "your-secret-key-change-in-production"


def validate_production_startup(settings: Any) -> None:
    """Falha rápido no startup se variáveis críticas não estiverem adequadas à produção."""
    if settings.environment.lower() != "production":
        return

    errors: list[str] = []

    if not settings.secret_key.strip() or settings.secret_key == _DEFAULT_SECRET:
        errors.append("SECRET_KEY deve ser definido com um valor forte (não o padrão do template).")

    if settings.debug:
        errors.append("DEBUG deve ser false em produção.")

    th = settings.trusted_hosts.strip()
    if not th or th == "*":
        errors.append(
            "TRUSTED_HOSTS deve listar hosts explícitos em produção (ex.: api.seudominio.com,.seudominio.com); não use *."
        )

    if errors:
        msg = "Configuração inválida para produção:\n" + "\n".join(f"  - {e}" for e in errors)
        raise RuntimeError(msg)

    if settings.expose_api_docs:
        logger.warning(
            "EXPOSE_API_DOCS está ativo em produção; considere desativar para reduzir superfície de ataque."
        )

    if not (settings.sendgrid_api_key or "").strip():
        logger.warning(
            "SENDGRID_API_KEY não configurado — emails de cadastro e compra não serão enviados."
        )
    else:
        logger.info(
            "SendGrid configurado (remetente: %s).",
            settings.sendgrid_from_email,
        )
