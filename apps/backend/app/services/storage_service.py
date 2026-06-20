"""
Serviço de armazenamento de fotos.

Upload via boto3 put_object(Body=bytes) para o R2/S3 receberem Content-Length.
upload_fileobj com BytesIO pode falhar em produção com MissingContentLength.
"""

import io
import re
from typing import BinaryIO, Optional
from uuid import UUID

from botocore.exceptions import ClientError

from app.services.storage_factory import build_s3_client_and_public_config

# Derivados (thumbnail/watermark) são imutáveis por photo_id — cache longo no browser/CDN.
DERIVATIVE_CACHE_CONTROL = "public, max-age=31536000, immutable"
_DERIVATIVE_EXTENSIONS = ("jpg", "jpeg", "png", "webp")


def safe_album_storage_name(album_name: str) -> str:
    return re.sub(r"[^a-zA-Z0-9_-]", "_", album_name or "").strip("_") or "album"


class StorageService:
    """Upload, URLs assinadas e delete em bucket S3-compatible (R2, Tebi, AWS)."""

    def __init__(self):
        self.s3_client, self.bucket_name, self._public = build_s3_client_and_public_config()
        self.s3_resource = None

    @property
    def uses_public_derivative_urls(self) -> bool:
        return bool((self._public.storage_public_base_url or "").strip())

    def get_derivative_url(self, s3_path: Optional[str], *, expiration: int = 3600) -> Optional[str]:
        """
        URL para thumbnail/watermark: pública e estável se STORAGE_PUBLIC_BASE_URL estiver definido;
        caso contrário, presigned (expira em `expiration` segundos).
        """
        if not s3_path:
            return None
        if self.uses_public_derivative_urls:
            url = self.get_public_url(s3_path)
            if url and url.startswith("http"):
                return url
        return self.get_presigned_url(s3_path, expiration=expiration)

    @staticmethod
    def _image_content_type(file_ext: str) -> str:
        e = (file_ext or "jpg").lower()
        if e in ("jpg", "jpeg"):
            return "image/jpeg"
        if e == "png":
            return "image/png"
        if e == "gif":
            return "image/gif"
        if e == "webp":
            return "image/webp"
        return f"image/{e}"

    def _raise_s3_write_error(self, err: ClientError) -> None:
        code = (err.response.get("Error") or {}).get("Code", "") or ""
        if code == "AccessDenied":
            raise PermissionError(
                "O R2 recusou escrita (AccessDenied). No Cloudflare: R2 → Overview → "
                "Manage R2 API Tokens — cria/edita um token com permissão de escrita no bucket "
                "(Admin Read and Write ou Object Read & Write no recurso certo). Confirma que "
                "R2_BUCKET_NAME coincide com o nome do bucket, e que R2_ACCOUNT_ID "
                "e as chaves são do mesmo account que o bucket. "
                "https://developers.cloudflare.com/r2/api/tokens/"
            ) from err
        raise Exception(f"Erro ao gravar no storage: {err}") from err

    def _put_object_bytes(
        self,
        s3_key: str,
        body: bytes,
        content_type: str,
        *,
        cache_control: Optional[str] = None,
    ) -> None:
        try:
            params: dict = {
                "Bucket": self.bucket_name,
                "Key": s3_key,
                "Body": body,
                "ContentType": content_type,
            }
            if cache_control:
                params["CacheControl"] = cache_control
            self.s3_client.put_object(**params)
        except ClientError as e:
            self._raise_s3_write_error(e)

    def upload_photo(
        self,
        album_id: UUID,
        album_name: str,
        photo_id: UUID,
        file_content: BinaryIO,
        filename: str,
        is_watermark: bool = False,
        is_thumbnail: bool = False,
    ) -> str:
        if not self.bucket_name:
            raise ValueError("S3 bucket não configurado")

        if is_thumbnail:
            file_type = "thumbnail"
        elif is_watermark:
            file_type = "watermark"
        else:
            file_type = "original"

        import re

        safe_album_name = safe_album_storage_name(album_name)
        file_ext = filename.split(".")[-1] if "." in filename else "jpg"
        s3_key = f"photos/{safe_album_name}/{photo_id}/{file_type}.{file_ext}"
        content_type = self._image_content_type(file_ext)

        try:
            file_content.seek(0)
            if isinstance(file_content, io.BytesIO):
                content_bytes = file_content.getvalue()
            else:
                content_bytes = file_content.read()

            self._put_object_bytes(
                s3_key,
                content_bytes,
                content_type,
                cache_control=DERIVATIVE_CACHE_CONTROL if (is_thumbnail or is_watermark) else None,
            )
            return f"s3://{self.bucket_name}/{s3_key}"

        except PermissionError:
            raise
        except ClientError as e:
            self._raise_s3_write_error(e)

    def get_presigned_url(
        self,
        s3_path: str,
        expiration: int = 3600,
        *,
        attachment_filename: Optional[str] = None,
    ) -> Optional[str]:
        try:
            if s3_path.startswith("s3://"):
                path_parts = s3_path.replace("s3://", "").split("/", 1)
                bucket = path_parts[0]
                key = path_parts[1] if len(path_parts) > 1 else ""
            else:
                bucket = self.bucket_name
                key = s3_path

            params: dict = {"Bucket": bucket, "Key": key}
            if attachment_filename:
                # Força descarga com nome sugerido (Safari iOS ignora muito `a.download` em blobs cross-origin).
                safe = attachment_filename.replace('"', "").replace("\\", "").replace("\r", "").replace("\n", "")
                if safe:
                    params["ResponseContentDisposition"] = f'attachment; filename="{safe}"'

            return self.s3_client.generate_presigned_url(
                "get_object", Params=params, ExpiresIn=expiration
            )

        except ClientError as e:
            print(f"Erro ao gerar URL pré-assinada: {str(e)}")
            return None

    def get_public_url(self, s3_path: str) -> Optional[str]:
        try:
            if s3_path.startswith("s3://"):
                path_parts = s3_path.replace("s3://", "").split("/", 1)
                key = path_parts[1] if len(path_parts) > 1 else ""
            else:
                key = s3_path
            return self._public.url_for_key(key)
        except Exception as e:
            print(f"Erro ao gerar URL pública: {str(e)}")
            return None

    def download_file(self, s3_path: str) -> bytes:
        try:
            if s3_path.startswith("s3://"):
                path_parts = s3_path.replace("s3://", "").split("/", 1)
                bucket = path_parts[0]
                key = path_parts[1] if len(path_parts) > 1 else ""
            else:
                bucket = self.bucket_name
                key = s3_path

            response = self.s3_client.get_object(Bucket=bucket, Key=key)
            return response["Body"].read()

        except ClientError as e:
            if e.response["Error"]["Code"] == "NoSuchKey":
                raise FileNotFoundError(f"Arquivo não encontrado no S3: {s3_path}") from e
            raise Exception(f"Erro ao fazer download do arquivo: {str(e)}") from e

    def delete_photo(self, s3_path: str) -> bool:
        try:
            if s3_path.startswith("s3://"):
                path_parts = s3_path.replace("s3://", "").split("/", 1)
                bucket = path_parts[0]
                key = path_parts[1] if len(path_parts) > 1 else ""
            else:
                bucket = self.bucket_name
                key = s3_path

            self.s3_client.delete_object(Bucket=bucket, Key=key)
            return True

        except ClientError as e:
            print(f"Erro ao deletar foto: {str(e)}")
            return False

    def object_exists(self, s3_key: str) -> bool:
        """Verifica se um object key existe no bucket (HEAD)."""
        if not s3_key or not self.bucket_name:
            return False
        try:
            self.s3_client.head_object(Bucket=self.bucket_name, Key=s3_key)
            return True
        except ClientError as e:
            code = (e.response.get("Error") or {}).get("Code", "")
            if code in ("404", "NoSuchKey", "NotFound", "403"):
                return False
            raise

    def find_derivative_path(
        self,
        album_name: str,
        photo_id: UUID,
        file_type: str,
    ) -> Optional[str]:
        """
        Procura derivative no R2 pelo padrão photos/{album}/{photo_id}/{file_type}.{ext}.
        Usado para alinhar DB quando o worker gravou ficheiros mas não actualizou a linha.
        """
        if not self.bucket_name:
            return None
        safe_album_name = safe_album_storage_name(album_name)
        for ext in _DERIVATIVE_EXTENSIONS:
            key = f"photos/{safe_album_name}/{photo_id}/{file_type}.{ext}"
            if self.object_exists(key):
                return f"s3://{self.bucket_name}/{key}"
        return None

    def upload_staging(self, photo_id: UUID, file_content: bytes, filename: str) -> str:
        if not self.bucket_name:
            raise ValueError("S3 bucket não configurado")
        file_ext = filename.split(".")[-1] if "." in filename else "jpg"
        s3_key = f"staging/{photo_id}/raw.{file_ext}"
        self._put_object_bytes(s3_key, file_content, self._image_content_type(file_ext))
        return f"s3://{self.bucket_name}/{s3_key}"

    def upload_photo_ai_input(self, token: str, file_content: bytes) -> str:
        if not self.bucket_name:
            raise ValueError("S3 bucket não configurado")
        s3_key = f"staging/photo-ai/{token}/input.jpg"
        self._put_object_bytes(s3_key, file_content, "image/jpeg")
        return f"s3://{self.bucket_name}/{s3_key}"

    def upload_job_output(self, job_id: str, file_content: bytes, suffix: str = "jpg") -> str:
        if not self.bucket_name:
            raise ValueError("S3 bucket não configurado")
        s3_key = f"jobs/{job_id}/out.{suffix}"
        self._put_object_bytes(s3_key, file_content, self._image_content_type(suffix))
        return f"s3://{self.bucket_name}/{s3_key}"

    def upload_photographer_badge_jpeg(self, user_id: UUID, jpeg_bytes: bytes) -> str:
        """Grava badge sempre como badge.jpg (conteúdo já normalizado)."""
        if not self.bucket_name:
            raise ValueError("S3 bucket não configurado")
        s3_key = f"photographers/{user_id}/badge.jpg"
        self._put_object_bytes(s3_key, jpeg_bytes, "image/jpeg")
        return f"s3://{self.bucket_name}/{s3_key}"

    def upload_event_cover_jpeg(self, event_id: UUID, jpeg_bytes: bytes) -> str:
        """Grava capa do evento sempre como cover.jpg (conteúdo já normalizado)."""
        if not self.bucket_name:
            raise ValueError("S3 bucket não configurado")
        s3_key = f"events/{event_id}/cover.jpg"
        self._put_object_bytes(
            s3_key,
            jpeg_bytes,
            "image/jpeg",
            cache_control=DERIVATIVE_CACHE_CONTROL,
        )
        return f"s3://{self.bucket_name}/{s3_key}"
