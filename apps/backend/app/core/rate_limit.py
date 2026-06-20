"""
Rate limiting global com Redis (async) e fallback em memória.

Usa janela fixa por minuto por IP (ou IP derivado de X-Forwarded-For se trust_proxy_headers).
"""

from __future__ import annotations

import logging
import time
from typing import TYPE_CHECKING

from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import JSONResponse, Response

from app.core.config import settings

if TYPE_CHECKING:
    import redis.asyncio as redis_async

logger = logging.getLogger(__name__)

_MEMORY_BUCKETS: dict[str, tuple[int, int]] = {}
"""ip -> (count na janela atual, window_id)."""


def _client_ip(request: Request) -> str:
    if settings.trust_proxy_headers:
        forwarded = request.headers.get("x-forwarded-for")
        if forwarded:
            part = forwarded.split(",")[0].strip()
            if part:
                return part
    if request.client:
        return request.client.host
    return "unknown"


def _window_id(ts: float | None = None) -> int:
    return int((ts or time.time()) // 60)


async def _check_redis(
    redis: redis_async.Redis,
    key: str,
    limit: int,
) -> tuple[bool, int]:
    """Retorna (allow, current_count). Janela de 60s alinhada ao relógio."""
    wid = _window_id()
    redis_key = f"rl:{key}:{wid}"
    pipe = redis.pipeline()
    pipe.incr(redis_key)
    pipe.expire(redis_key, 120)
    results = await pipe.execute()
    count = int(results[0])
    return count <= limit, count


def _check_memory(ip_key: str, limit: int) -> tuple[bool, int]:
    wid = _window_id()
    entry = _MEMORY_BUCKETS.get(ip_key)
    if entry is None or entry[1] != wid:
        _MEMORY_BUCKETS[ip_key] = (1, wid)
        return True, 1
    count, w = entry
    if count >= limit:
        return False, count
    count += 1
    _MEMORY_BUCKETS[ip_key] = (count, w)
    return True, count


class RateLimitMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next) -> Response:
        if not settings.rate_limit_enabled:
            return await call_next(request)

        if request.method == "OPTIONS":
            return await call_next(request)

        path = request.url.path
        if path == "/health" or path.startswith("/health/"):
            return await call_next(request)

        is_upload = request.method == "POST" and path.startswith("/api/photos/upload/")
        limit = max(
            1,
            settings.rate_limit_upload_requests_per_minute
            if is_upload
            else settings.rate_limit_requests_per_minute,
        )
        ip = _client_ip(request)
        redis_client = getattr(request.app.state, "rate_limit_redis", None)

        allowed = True
        count = 0
        try:
            if redis_client is not None:
                allowed, count = await _check_redis(redis_client, ip, limit)
            else:
                allowed, count = _check_memory(ip, limit)
        except Exception as e:
            logger.warning("Rate limit Redis falhou; usando memória: %s", e)
            allowed, count = _check_memory(ip, limit)

        if not allowed:
            retry_after = 60 - int(time.time()) % 60
            if retry_after <= 0:
                retry_after = 60
            return JSONResponse(
                status_code=429,
                content={"detail": "Demasiados pedidos. Tente mais tarde.", "limit_per_minute": limit},
                headers={"Retry-After": str(retry_after)},
            )

        response = await call_next(request)
        response.headers.setdefault("X-RateLimit-Limit", str(limit))
        response.headers.setdefault("X-RateLimit-Remaining", str(max(0, limit - count)))
        return response
