"""Aplicação Celery — broker Redis recomendado."""

from app.core.ssl_bundle import ensure_default_ca_bundle

ensure_default_ca_bundle()

from celery import Celery

from app.core.config import settings


def create_celery() -> Celery:
    broker = (settings.celery_broker_url or "").strip()
    if not broker:
        broker = "redis://127.0.0.1:6379/0"
    backend = (settings.celery_result_backend or "").strip() or broker
    app = Celery(
        "photo_events",
        broker=broker,
        backend=backend,
        include=["app.workers.tasks"],
    )
    app.conf.update(
        task_serializer="json",
        accept_content=["json"],
        result_serializer="json",
        timezone="UTC",
        enable_utc=True,
        task_track_started=True,
        task_default_queue="photos",
        # Tarefas longas (PIL + R2): evita prefetch que prende slots com jobs ainda não ack
        worker_prefetch_multiplier=1,
        task_acks_late=True,
        task_reject_on_worker_lost=True,
        broker_connection_retry_on_startup=True,
        task_time_limit=900,
        task_soft_time_limit=840,
        task_routes={
            "app.workers.tasks.process_photo_upload": {"queue": "photos"},
            "photos.apply_album_watermarks": {"queue": "photos"},
            "photos.apply_watermark": {"queue": "photos"},
            "photos.extract_face_embedding": {"queue": "photo_ai"},
            "app.workers.tasks.process_photo_ai_edit": {"queue": "photo_ai"},
        },
    )
    return app


celery_app = create_celery()
