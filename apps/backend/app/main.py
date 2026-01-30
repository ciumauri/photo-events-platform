from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import settings
from app.api import events, auth, photos, orders, facial_search, photographers, admin

app = FastAPI(
    title="Photo Events Platform API",
    description="API para plataforma de venda de fotos de eventos",
    version="1.0.0",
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
app.include_router(events.router)
app.include_router(photos.router)
app.include_router(orders.router)
app.include_router(photographers.router)
app.include_router(facial_search.router)
app.include_router(admin.router)


@app.get("/")
async def root():
    return {"message": "Photo Events Platform API"}


@app.get("/health")
async def health():
    return {"status": "ok"}
