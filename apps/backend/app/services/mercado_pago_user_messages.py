"""Mensagens amigáveis para erros comuns devolvidos pela API Mercado Pago."""


def friendly_mercado_pago_error(message: str) -> str:
    """
    Traduz erros recorrentes da API (inglês / técnico) para orientação em português.
    Se não for um caso conhecido, devolve a mensagem original.
    """
    if not message:
        return "Erro ao comunicar com o Mercado Pago."

    lower = message.lower()

    # PIX: conta do vendedor sem chave PIX — não gera QR copia-e-cola.
    # Docs / ajuda MP: erro-collector-user-no-key-qr-render
    if (
        "collector user without key" in lower
        or "without key enabled for qr" in lower
        or (
            "financial identity" in lower
            and ("collector" in lower or "without key" in lower or "qr" in lower)
        )
    ):
        return (
            "A conta Mercado Pago associada ao Access Token não tem chave PIX cadastrada "
            "e ativa (identidade financeira). Cadastre uma chave PIX na mesma conta em que "
            "gerou as credenciais da integração (app ou site Mercado Pago: área PIX). "
            "Sem isso, a API não gera QR/copia-e-cola. "
            "Ajuda: https://www.mercadopago.com.br/ajuda/erro-collector-user-no-key-qr-render_36544"
        )

    return message


def format_mercado_pago_api_error_body(data: dict, *, status_code: int, fallback_body: str) -> str:
    """Junta message + causes da resposta JSON típica de erro da API MP."""
    parts: list[str] = []
    m = data.get("message")
    if m:
        parts.append(str(m).strip())
    causes = data.get("cause")
    if isinstance(causes, list):
        for c in causes:
            if isinstance(c, dict):
                desc = c.get("description") or c.get("message")
                if desc:
                    s = str(desc).strip()
                    if s and s not in parts:
                        parts.append(s)
    if not parts:
        return (fallback_body or "").strip() or f"Erro Mercado Pago HTTP {status_code}"
    return ": ".join(parts)
