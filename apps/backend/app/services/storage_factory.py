"""
Adaptador de object storage: R2 (igual ao tubequant apps/api), S3-compatible ou AWS.

R2: só R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET_NAME —
endpoint https://{R2_ACCOUNT_ID}.r2.cloudflarestorage.com (como generated_image_storage.py).
"""

from __future__ import annotations

import os
from dataclasses import dataclass
from typing import Any, Optional, Tuple

import boto3
from botocore.client import Config

from app.core.config import settings
from app.core.ssl_bundle import certifi_ca_bundle_path


@dataclass
class PublicUrlConfig:
    bucket_name: str
    region: str
    storage_public_base_url: Optional[str] = None
    endpoint_url: Optional[str] = None

    def url_for_key(self, key: str) -> Optional[str]:
        try:
            if self.storage_public_base_url:
                return f"{self.storage_public_base_url.rstrip('/')}/{key}"
            if self.endpoint_url:
                endpoint = self.endpoint_url.rstrip("/")
                return f"{endpoint}/{self.bucket_name}/{key}"
            return f"https://{self.bucket_name}.s3.{self.region}.amazonaws.com/{key}"
        except Exception:
            return None


def _r2_s3_endpoint() -> str:
    """Igual ao tubequant `generated_image_storage._get_r2_client`: só account id."""
    account_id = (settings.r2_account_id or "").strip()
    if not account_id:
        raise ValueError("R2: define R2_ACCOUNT_ID (mesmo .env que tubequant apps/api).")
    return f"https://{account_id}.r2.cloudflarestorage.com"


def _r2_configured() -> bool:
    """Igual ao tubequant `generated_image_storage._r2_configured`."""
    return bool(
        (settings.r2_account_id or "").strip()
        and (settings.r2_access_key_id or "").strip()
        and (settings.r2_secret_access_key or "").strip()
        and (settings.r2_bucket_name or "").strip()
    )


def _get_r2_client():
    """Cliente boto3 S3-compatible para R2 — mesmo padrão que tubequant + verify explícito (TLS/SNI)."""
    endpoint = _r2_s3_endpoint()
    verify = certifi_ca_bundle_path()
    return boto3.client(
        service_name="s3",
        endpoint_url=endpoint,
        aws_access_key_id=(settings.r2_access_key_id or "").strip(),
        aws_secret_access_key=(settings.r2_secret_access_key or "").strip(),
        region_name="auto",
        verify=verify,
    )


def _build_r2() -> Tuple[Any, str, PublicUrlConfig]:
    client = _get_r2_client()
    endpoint = _r2_s3_endpoint()
    bucket = (settings.r2_bucket_name or "").strip()
    pub_base = (settings.storage_public_base_url or "").strip() or None
    pub = PublicUrlConfig(
        bucket_name=bucket,
        region=settings.s3_region,
        storage_public_base_url=pub_base,
        endpoint_url=endpoint,
    )
    return client, bucket, pub


def _build_s3_compatible() -> Tuple[Any, str, PublicUrlConfig]:
    os.environ["AWS_DEFAULT_REGION"] = settings.s3_region
    os.environ["AWS_REGION"] = settings.s3_region

    session = boto3.Session(
        aws_access_key_id=settings.s3_access_key_id,
        aws_secret_access_key=settings.s3_secret_access_key,
        region_name=settings.s3_region,
    )
    config = Config(
        signature_version="s3v4",
        s3={"addressing_style": "path"},
        retries={"max_attempts": 0, "mode": "standard"},
    )
    s3_resource = session.resource(
        "s3",
        endpoint_url=settings.s3_endpoint_url,
        config=config,
        verify=certifi_ca_bundle_path(),
    )
    client = s3_resource.meta.client

    try:
        event_emitter = client.meta.events
        if hasattr(event_emitter, "_emitter"):
            handlers = event_emitter._emitter._handlers.get("needs-retry.s3", [])
            for handler in list(handlers):
                if "redirect_from_error" in str(handler):
                    try:
                        event_emitter.unregister("needs-retry.s3", handler)
                    except Exception:
                        pass
    except Exception:
        pass

    bucket = (settings.s3_bucket_name or "").strip()
    pub_base = (settings.storage_public_base_url or "").strip() or None
    pub = PublicUrlConfig(
        bucket_name=bucket,
        region=settings.s3_region,
        storage_public_base_url=pub_base,
        endpoint_url=(settings.s3_endpoint_url or "").strip() or None,
    )
    return client, bucket, pub


def _build_aws() -> Tuple[Any, str, PublicUrlConfig]:
    client = boto3.client(
        "s3",
        aws_access_key_id=settings.s3_access_key_id,
        aws_secret_access_key=settings.s3_secret_access_key,
        region_name=settings.s3_region,
        verify=certifi_ca_bundle_path(),
    )
    bucket = (settings.s3_bucket_name or "").strip()
    pub_base = (settings.storage_public_base_url or "").strip() or None
    pub = PublicUrlConfig(
        bucket_name=bucket,
        region=settings.s3_region,
        storage_public_base_url=pub_base,
        endpoint_url=None,
    )
    return client, bucket, pub


def build_s3_client_and_public_config() -> Tuple[Any, str, PublicUrlConfig]:
    """
    STORAGE_PROVIDER=auto|r2|s3_compatible|aws

    auto: R2 se _r2_configured(); senão S3_ENDPOINT_URL; senão AWS.
    """
    provider = (settings.storage_provider or "auto").strip().lower()
    if provider not in ("auto", "r2", "s3_compatible", "aws"):
        provider = "auto"

    if provider == "r2":
        if not _r2_configured():
            raise ValueError(
                "STORAGE_PROVIDER=r2: faltam R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, "
                "R2_SECRET_ACCESS_KEY ou R2_BUCKET_NAME (conjunto igual ao tubequant)."
            )
        return _build_r2()

    if provider == "s3_compatible":
        if not (settings.s3_endpoint_url or "").strip():
            raise ValueError("STORAGE_PROVIDER=s3_compatible exige S3_ENDPOINT_URL")
        return _build_s3_compatible()

    if provider == "aws":
        return _build_aws()

    if _r2_configured():
        return _build_r2()
    if (settings.s3_endpoint_url or "").strip():
        return _build_s3_compatible()
    return _build_aws()
