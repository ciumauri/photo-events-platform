from app.core.ssl_bundle import ensure_default_ca_bundle

ensure_default_ca_bundle()

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import settings
from app.api import (
    albums,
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
from app.redoc_wrapper import get_redoc_html_fixed

app = FastAPI(
    title="Photo Events Platform API",
    description="API para plataforma de venda de fotos de álbuns",
    version="1.0.0",
    redoc_url=None,  # Desabilitar ReDoc automático para usar rota customizada
)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Rotas
app.include_router(auth.router)
app.include_router(albums.router)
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


# Documentação com ReDoc corrigido (versão estável, não @next)
@app.get("/redoc", include_in_schema=False)
async def redoc():
    """Serve ReDoc documentation usando CDN estável"""
    return get_redoc_html_fixed()


@app.get("/")
async def root():
    return {"message": "Photo Events Platform API"}


@app.get("/health")
async def health():
    return {"status": "ok"}
