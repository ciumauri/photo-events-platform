from urllib.parse import urlparse, urlunparse

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


def _normalize_database_url(url: str) -> str:
    """Garante que o nome do banco seja photo_events, não photo_events_user."""
    try:
        parsed = urlparse(url)
        path = (parsed.path or "").strip("/")
        if path == "photo_events_user":
            parsed = parsed._replace(path="/photo_events")
            return urlunparse(parsed)
    except Exception:
        pass
    return url


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", case_sensitive=False, extra="ignore")

    # App
    app_name: str = "Photo Events Platform"
    debug: bool = False
    # development | staging | production — validação extra no startup se production
    environment: str = Field(default="development", validation_alias="ENVIRONMENT")

    # Hosts permitidos no Host header (TrustedHostMiddleware). Separados por vírgula; * = qualquer (só dev).
    trusted_hosts: str = Field(default="*", validation_alias="TRUSTED_HOSTS")
    # Documentação OpenAPI/Swagger e ReDoc
    expose_api_docs: bool = Field(default=True, validation_alias="EXPOSE_API_DOCS")
    security_headers_enabled: bool = Field(default=True, validation_alias="SECURITY_HEADERS_ENABLED")

    # Rate limit global (Redis opcional; sem URL usa memória no processo)
    rate_limit_enabled: bool = Field(default=True, validation_alias="RATE_LIMIT_ENABLED")
    rate_limit_redis_url: str = Field(default="", validation_alias="RATE_LIMIT_REDIS_URL")
    rate_limit_requests_per_minute: int = Field(default=120, validation_alias="RATE_LIMIT_REQUESTS_PER_MINUTE")
    rate_limit_upload_requests_per_minute: int = Field(
        default=600, validation_alias="RATE_LIMIT_UPLOAD_REQUESTS_PER_MINUTE"
    )
    # Se true, o IP para rate limit usa o primeiro X-Forwarded-For (atrás de proxy/CDN)
    trust_proxy_headers: bool = Field(default=False, validation_alias="TRUST_PROXY_HEADERS")

    # Database (nome do banco deve ser photo_events; photo_events_user é o usuário)
    database_url: str = "postgresql://user:password@localhost:5432/photo_events"

    @property
    def database_url_normalized(self) -> str:
        """URL do banco com nome do banco corrigido (photo_events, não photo_events_user)."""
        return _normalize_database_url(self.database_url)

    # JWT
    secret_key: str = "your-secret-key-change-in-production"
    algorithm: str = "HS256"
    access_token_expire_minutes: int = 1440  # 24 horas (era 30 minutos)
    refresh_token_expire_days: int = 30  # 30 dias (era 7 dias)

    # Partilha de download (fotos pagas): link com JWT expira em horas
    share_download_default_hours: int = 24
    share_download_max_hours: int = 72
    share_download_max_photos: int = 30

    # Storage de ficheiros — R2 como no tubequant (Manage R2 API Tokens).
    # STORAGE_PROVIDER: auto | r2 | s3_compatible | aws
    storage_provider: str = "auto"
    # R2 (nomes iguais ao tubequant apps/api .env)
    r2_account_id: str = ""
    r2_access_key_id: str = ""
    r2_secret_access_key: str = ""
    r2_bucket_name: str = ""
    storage_public_base_url: str = ""
    # Reservado (tubequant); não usado pelo pipeline de fotos deste projeto
    generated_images_storage_path: str = ""
    generated_videos_storage_path: str = ""

    # Alternativa: S3-compatible (S3_ENDPOINT_URL) ou AWS
    s3_endpoint_url: str = ""
    s3_access_key_id: str = ""
    s3_secret_access_key: str = ""
    s3_bucket_name: str = ""
    s3_region: str = "us-east-1"

    # Payment
    mercado_pago_access_token: str = ""
    mercado_pago_public_key: str = ""
    # Comissão da plataforma (SaaS) sobre o valor bruto do pedido; o dashboard/carteira mostram o líquido do fotógrafo
    platform_fee_percent: float = 10.0

    # Email (SendGrid)
    sendgrid_api_key: str = ""
    sendgrid_from_email: str = "noreply@registraae.com"
    sendgrid_from_name: str = "Registraaê"
    # URL pública do site (links em emails). Ex.: https://registraae.com
    frontend_url: str = Field(default="", validation_alias="FRONTEND_URL")
    # Recebe cópia automática de pedidos de saque (PIX) dos fotógrafos; vazio = não envia email ao admin
    platform_finance_notification_email: str = ""

    # Processamento com IA (Hugging Face ou Pillow local — substitui Gemini)
    huggingface_token: str = ""  # Token em https://huggingface.co/settings/tokens (opcional; sem token usa Pillow)
    ai_processing_enabled: bool = True
    # Deprecated (não usado no upload; mantido para compatibilidade com rotas antigas)
    google_gemini_api_key: str = ""

    # Google OAuth 2.0
    google_oauth_client_id: str = ""
    google_oauth_client_secret: str = ""
    google_oauth_redirect_uri: str = "http://localhost:3000/auth/google/callback"

    # CORS
    cors_origins: str = "http://localhost:3000"

    # Celery (Redis como broker; vazio = upload síncrono no processo da API)
    celery_broker_url: str = ""
    celery_result_backend: str = ""

    # Embedding facial no upload (fila photo_ai separada; não bloqueia miniatura)
    photo_face_embedding_enabled: bool = Field(default=True, validation_alias="PHOTO_FACE_EMBEDDING_ENABLED")

    # Pool SQLAlchemy (API + workers Celery)
    db_pool_size: int = Field(default=5, validation_alias="DB_POOL_SIZE")
    db_max_overflow: int = Field(default=20, validation_alias="DB_MAX_OVERFLOW")

    @property
    def celery_configured(self) -> bool:
        return bool(self.celery_broker_url and self.celery_broker_url.strip())

    @property
    def cors_origins_list(self) -> list[str]:
        """Converte cors_origins string em lista"""
        if isinstance(self.cors_origins, str):
            return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]
        return (
            self.cors_origins if isinstance(self.cors_origins, list) else ["http://localhost:3000"]
        )

    @property
    def trusted_hosts_list(self) -> list[str]:
        raw = (self.trusted_hosts or "").strip()
        if not raw or raw == "*":
            return ["*"]
        return [h.strip() for h in raw.split(",") if h.strip()]


settings = Settings()
