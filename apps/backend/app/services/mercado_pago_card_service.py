"""Pagamento com cartão via token (Checkout Brick / API Mercado Pago)."""

from __future__ import annotations

import uuid
from decimal import Decimal

import httpx

MP_PAYMENTS_URL = "https://api.mercadopago.com/v1/payments"


def create_card_payment(
    access_token: str,
    *,
    token: str,
    transaction_amount: Decimal,
    payer_email: str,
    payment_method_id: str,
    issuer_id: str,
    installments: int,
    description: str | None = None,
    timeout_s: float = 45.0,
) -> dict[str, int | str]:
    amount = float(Decimal(str(transaction_amount)).quantize(Decimal("0.01")))
    if amount <= 0:
        raise ValueError("Valor inválido")

    payload: dict = {
        "transaction_amount": amount,
        "token": token.strip(),
        "description": (description or "Compra — Registraaê").strip()[:240],
        "installments": installments,
        "payment_method_id": payment_method_id.strip(),
        "issuer_id": str(issuer_id).strip() if issuer_id else None,
        "payer": {"email": payer_email.strip()},
        "external_reference": str(uuid.uuid4()),
    }
    if payload["issuer_id"] is None or payload["issuer_id"] == "":
        del payload["issuer_id"]

    headers = {
        "Authorization": f"Bearer {access_token}",
        "Content-Type": "application/json",
        "X-Idempotency-Key": str(uuid.uuid4()),
    }

    with httpx.Client(timeout=timeout_s) as client:
        r = client.post(MP_PAYMENTS_URL, json=payload, headers=headers)

    try:
        data = r.json()
    except Exception as exc:
        raise ValueError(f"Resposta inválida do Mercado Pago (HTTP {r.status_code})") from exc

    if r.status_code >= 400:
        msg = data.get("message") or data.get("error") or r.text
        cause = data.get("cause")
        if isinstance(cause, list) and cause:
            d0 = cause[0] if isinstance(cause[0], dict) else {}
            desc = d0.get("description")
            if desc:
                msg = f"{msg}: {desc}"
        raise ValueError(str(msg))

    pid = data.get("id")
    st = (data.get("status") or "pending").lower()
    if pid is None:
        raise ValueError("Mercado Pago não devolveu id de pagamento")

    return {"payment_id": int(pid), "status": st}
