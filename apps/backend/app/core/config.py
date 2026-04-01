from urllib.parse import urlparse, urlunparse

from pydantic_settings import BaseSettings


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
    # App
    app_name: str = "Photo Events Platform"
    debug: bool = False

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

    # S3 Storage (Tebi ou AWS S3)
    # Para Tebi: configure s3_endpoint_url com https://s3.tebi.io
    # Para AWS S3: deixe s3_endpoint_url vazio
    # Documentação Tebi: https://docs.tebi.io/guides/python-boto3
    s3_endpoint_url: str = ""  # URL do Tebi (https://s3.tebi.io) ou vazio para AWS S3
    s3_access_key_id: str = ""
    s3_secret_access_key: str = ""
    s3_bucket_name: str = ""
    s3_region: str = "us-east-1"

    # Payment
    mercado_pago_access_token: str = ""
    mercado_pago_public_key: str = ""

    # Email (SendGrid)
    sendgrid_api_key: str = ""
    sendgrid_from_email: str = "noreply@registraae.com"
    sendgrid_from_name: str = "Registraaê"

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

    class Config:
        env_file = ".env"
        case_sensitive = False
        extra = "ignore"  # Ignorar campos extras no .env


settings = Settings()
