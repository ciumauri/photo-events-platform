from app.core.ssl_bundle import ensure_default_ca_bundle

ensure_default_ca_bundle()

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from starlette.middleware.trustedhost import TrustedHostMiddleware

from app.api import (
    albums,
    album_members,
    album_enrollments,
    events,
    event_enrollments,
    auth,
    photos,
    orders,
    facial_search,
    photographers,
    admin,
    admin_finance,
    google_oauth,
    photo_ai,
    dashboard,
    checkout,
    webhooks,
)
from app.core.config import settings
from app.core.rate_limit import RateLimitMiddleware
from app.core.security_headers import SecurityHeadersMiddleware
from app.redoc_wrapper import get_redoc_html_fixed

logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    from app.core.production_validation import validate_production_startup

    validate_production_startup(settings)

    app.state.rate_limit_redis = None
    if settings.rate_limit_enabled and settings.rate_limit_redis_url.strip():
        try:
            import redis.asyncio as redis_async

            r = redis_async.from_url(
                settings.rate_limit_redis_url.strip(),
                decode_responses=True,
            )
            await r.ping()
            app.state.rate_limit_redis = r
            logger.info("Rate limiting: Redis disponível.")
        except Exception as e:
            logger.warning(
                "Rate limiting: Redis indisponível (%s); a usar limite em memória neste processo.",
                e,
            )

    yield

    r = getattr(app.state, "rate_limit_redis", None)
    if r is not None:
        await r.aclose()


_docs = settings.expose_api_docs

app = FastAPI(
    title="Photo Events Platform API",
    description="API para plataforma de venda de fotos de álbuns",
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/docs" if _docs else None,
    openapi_url="/openapi.json" if _docs else None,
    redoc_url=None,
)

# CORS (primeiro registado = mais interior na pilha)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.add_middleware(SecurityHeadersMiddleware)
app.add_middleware(RateLimitMiddleware)
app.add_middleware(TrustedHostMiddleware, allowed_hosts=settings.trusted_hosts_list)

# Rotas
app.include_router(auth.router)
app.include_router(event_enrollments.router)
app.include_router(events.router)
app.include_router(album_enrollments.router)
app.include_router(albums.router)
app.include_router(album_members.router)
app.include_router(album_members.invitations_router)
app.include_router(photos.router)
app.include_router(orders.router)
app.include_router(checkout.router)
app.include_router(photographers.router)
app.include_router(facial_search.router)
app.include_router(admin.router)
app.include_router(admin_finance.router, prefix="/api/admin")
app.include_router(google_oauth.router)
app.include_router(photo_ai.router)
app.include_router(dashboard.router)
app.include_router(webhooks.router)


if _docs:

    @app.get("/redoc", include_in_schema=False)
    async def redoc():
        """Serve ReDoc documentation usando CDN estável"""
        return get_redoc_html_fixed()


@app.get("/")
async def root():
    return {"message": "Photo Events Platform API"}


@app.get("/health")
async def health():
    from app.services.email_service import email_service

    face_recognition_available = False
    try:
        import face_recognition  # noqa: F401

        face_recognition_available = True
    except ImportError:
        pass

    return {
        "status": "ok",
        "face_recognition": face_recognition_available,
        "email": {
            "configured": email_service.is_configured(),
            "from": email_service.from_email if email_service.is_configured() else None,
        },
    }
