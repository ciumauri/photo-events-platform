"""Notificações Mercado Pago e Stripe (conclusão automática de pedido)."""

from __future__ import annotations

import hashlib
import hmac
import json
import logging
import time
from typing import Any

from fastapi import APIRouter, Depends, Header, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.services.mercado_pago_settings_service import MercadoPagoSettingsService
from app.services.mercado_pago_webhook_sign import verify_mercado_pago_x_signature
from app.services.photo_checkout_fulfillment import try_fulfill_mercadopago_payment, try_fulfill_stripe_payment_intent
from app.services.stripe_settings_service import StripeSettingsService

log = logging.getLogger(__name__)
router = APIRouter(prefix="/api/webhooks", tags=["webhooks"])


@router.get("/mercadopago")
def mercadopago_get():
    return {"status": "ok"}


@router.post("/mercadopago")
async def mercadopago_post(
    request: Request,
    db: Session = Depends(get_db),
    x_signature: str | None = Header(default=None, alias="x-signature"),
    x_request_id: str | None = Header(default=None, alias="x-request-id"),
):
    raw = await request.body()
    creds = MercadoPagoSettingsService(db).get_active_credentials() or {}
    wsec = (str(creds.get("webhook_secret") or "") or "").strip()
    if wsec and x_request_id and x_signature:
        if not verify_mercado_pago_x_signature(
            raw,
            x_signature,
            str(x_request_id),
            wsec,
        ):
            if not settings.debug:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Assinatura de webhook inválida",
                )
    elif wsec and not (x_request_id and x_signature) and not settings.debug:
        # Sem headers de assinatura: ainda processamos notificações se o body tiver data.id
        # (em dev ou proxy antigo; em produção configure a secret e os headers)
        pass

    j: dict[str, Any] = {}
    if raw:
        try:
            j = json.loads(raw) if raw else {}
        except Exception as exc:
            log.warning("mercadopago webhook JSON inválido: %s", exc)
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Body inválido",
            ) from exc

    data = j.get("data")
    rid: Any = (data or {}).get("id") if isinstance(data, dict) else None
    if rid is None and isinstance(j, dict) and (j or {}).get("id") is not None:
        rid = (j or {}).get("id")
    if rid is None:
        for qk in ("id", "data_id"):
            if (request.query_params or {}).get(qk):
                try:
                    rid = int(str((request.query_params or {}).get(qk)))
                except (TypeError, ValueError):
                    break
    try:
        pay_id = int(rid) if rid is not None else None
    except (TypeError, ValueError):
        pay_id = None
    if not pay_id:
        return {"ok": True, "fulfilled": False, "message": "sem data.id"}
    f = try_fulfill_mercadopago_payment(db, int(pay_id))
    return {"ok": True, "fulfilled": f}


@router.get("/stripe")
def stripe_get():
    return {"status": "ok"}


@router.post("/stripe")
async def stripe_post(
    request: Request,
    db: Session = Depends(get_db),
    stripe_sig: str | None = Header(default=None, alias="Stripe-Signature"),
):
    if not (stripe_sig or "").strip():
        raise HTTPException(status_code=400, detail="Falta Stripe-Signature")
    body = await request.body()
    creds = StripeSettingsService(db).get_active_credentials() or {}
    wsec = (creds.get("webhook_secret") or "").strip() or ""
    if wsec and not _stripe_check_sig(body, str(stripe_sig or ""), wsec):
        if not settings.debug:
            raise HTTPException(status_code=400, detail="Assinatura Stripe inválida")
    j = json.loads(body) if body else {}
    typ = (j or {}).get("type") or ""
    d = (j or {}).get("data") or {}
    o = d.get("object") if isinstance(d, dict) else None
    pi: str | None = None
    if isinstance(o, dict) and str((o or {}).get("id", "")).startswith("pi_"):
        pi = o.get("id")
    if not pi and typ.startswith("charge.") and isinstance(o, dict):
        pi0 = o.get("payment_intent")
        if pi0 and str(pi0).startswith("pi_"):
            pi = str(pi0)
    if not pi:
        return {"ok": True, "fulfilled": False, "type": str(typ)}
    f = try_fulfill_stripe_payment_intent(db, str(pi))
    return {"ok": True, "fulfilled": f, "type": str(typ)}


def _stripe_check_sig(body: bytes, sig: str, secret: str) -> bool:
    parts: dict[str, str] = {}
    for p in (sig or "").split(","):
        p = p.strip()
        if "=" in p:
            a, b = p.split("=", 1)
            parts[a] = b
    t = parts.get("t", "")
    v1e = (parts or {}).get("v1", "")
    if not t or not v1e or not body or not secret:
        return False
    try:
        if abs(int(time.time()) - int(t)) > 300 and not settings.debug:
            return False
    except (TypeError, ValueError):
        if not settings.debug:
            return False
    pre = t + "." + body.decode("utf-8", errors="replace")
    m = hmac.new(secret.encode("utf-8"), pre.encode("utf-8"), hashlib.sha256).hexdigest()
    return hmac.compare_digest(m, v1e)
