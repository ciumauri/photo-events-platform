"""
Serviço de armazenamento de fotos
Suporta Tebi (compatível com S3) e AWS S3
"""

import boto3
from botocore.client import Config
from botocore.exceptions import ClientError
from typing import BinaryIO, Optional
from uuid import UUID
import io
import os
import httpx

from app.core.config import settings


class StorageService:
    """Serviço para upload e gerenciamento de fotos no storage S3-compatible"""

    def __init__(self):
        """Inicializa cliente S3 (Tebi ou AWS S3)"""
        self.bucket_name = settings.s3_bucket_name
        self.s3_resource = None

        # Configurar cliente S3
        # Se endpoint_url estiver configurado, usa Tebi (S3-compatible)
        # Endpoint do Tebi: https://s3.tebi.io
        # Caso contrário, usa AWS S3 padrão
        if settings.s3_endpoint_url:
            # Tebi ou outro serviço S3-compatible
            # Seguindo a documentação do Tebi: https://docs.tebi.io/guides/python-boto3

            # Definir variáveis de ambiente
            os.environ["AWS_DEFAULT_REGION"] = settings.s3_region
            os.environ["AWS_REGION"] = settings.s3_region

            # Desabilitar completamente o sistema de retry que causa loops
            # Criar sessão customizada sem handlers de retry
            session = boto3.Session(
                aws_access_key_id=settings.s3_access_key_id,
                aws_secret_access_key=settings.s3_secret_access_key,
                region_name=settings.s3_region,
            )

            # Configuração que desabilita retry e detecção de região
            config = Config(
                signature_version="s3v4",
                s3={
                    "addressing_style": "path",
                },
                retries={
                    "max_attempts": 0,  # Desabilitar completamente retries
                    "mode": "standard",
                },
            )

            # Criar resource e client (conforme documentação Tebi)
            # A documentação do Tebi recomenda usar boto3.resource
            self.s3_resource = session.resource(
                "s3",
                endpoint_url=settings.s3_endpoint_url,
                config=config,
            )
            self.s3_client = self.s3_resource.meta.client

            # Remover TODOS os handlers de retry que podem causar loops
            try:
                # Remover handler de redirect_from_error
                event_emitter = self.s3_client.meta.events
                # Listar e remover todos os handlers de needs-retry.s3
                handlers_to_remove = []
                if hasattr(event_emitter, "_emitter"):
                    handlers = event_emitter._emitter._handlers.get("needs-retry.s3", [])
                    for handler in handlers:
                        if "redirect_from_error" in str(handler):
                            handlers_to_remove.append(handler)
                    for handler in handlers_to_remove:
                        try:
                            event_emitter.unregister("needs-retry.s3", handler)
                        except:
                            pass
            except Exception:
                pass
        else:
            # AWS S3 padrão
            self.s3_client = boto3.client(
                "s3",
                aws_access_key_id=settings.s3_access_key_id,
                aws_secret_access_key=settings.s3_secret_access_key,
                region_name=settings.s3_region,
            )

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
        """
        Faz upload de uma foto

        Args:
            album_id: ID do álbum
            album_name: Nome do álbum (usado para criar pasta)
            photo_id: ID da foto
            file_content: Conteúdo do arquivo (BinaryIO)
            filename: Nome do arquivo
            is_watermark: Se True, é a versão com watermark pesado (preview)
            is_thumbnail: Se True, é a miniatura degradada (grid)

        Returns:
            Caminho S3 do arquivo (ex: s3://bucket/photos/{album_name}/{photo_id}/original.jpg)
        """
        if not self.bucket_name:
            raise ValueError("S3 bucket não configurado")

        # Determinar tipo de arquivo
        if is_thumbnail:
            file_type = "thumbnail"
        elif is_watermark:
            file_type = "watermark"
        else:
            file_type = "original"

        # Normalizar nome do álbum para usar como nome de pasta (remover caracteres especiais)
        import re

        safe_album_name = re.sub(r"[^a-zA-Z0-9_-]", "_", album_name).strip("_")

        # Construir caminho: photos/{album_name}/{photo_id}/{tipo}.{ext}
        file_ext = filename.split(".")[-1] if "." in filename else "jpg"
        s3_key = f"photos/{safe_album_name}/{photo_id}/{file_type}.{file_ext}"

        try:
            # Resetar posição do arquivo para o início
            file_content.seek(0)

            # Obter bytes do arquivo
            if isinstance(file_content, io.BytesIO):
                content_bytes = file_content.getvalue()
            else:
                content_bytes = file_content.read()

            content_length = len(content_bytes)

            # Usar boto3 para gerar URL pré-assinada para PUT
            # Isso garante que a assinatura esteja correta
            presigned_url = self.s3_client.generate_presigned_url(
                "put_object",
                Params={
                    "Bucket": self.bucket_name,
                    "Key": s3_key,
                    "ContentType": f"image/{file_ext}",
                },
                ExpiresIn=3600,
            )

            # Fazer upload com httpx usando URL pré-assinada
            # Isso garante Content-Length correto
            # Timeout aumentado para uploads grandes (5 minutos)
            timeout = httpx.Timeout(300.0, connect=30.0)  # 5 minutos total, 30s para conectar
            with httpx.Client(timeout=timeout) as client:
                response = client.put(
                    presigned_url,
                    content=content_bytes,
                    headers={
                        "Content-Type": f"image/{file_ext}",
                        "Content-Length": str(content_length),
                    },
                )
                response.raise_for_status()

            # Retornar caminho S3
            return f"s3://{self.bucket_name}/{s3_key}"

        except ClientError as e:
            raise Exception(f"Erro ao fazer upload da foto: {str(e)}")

    def get_presigned_url(self, s3_path: str, expiration: int = 3600) -> Optional[str]:
        """
        Gera URL pré-assinada para acesso temporário a foto

        Args:
            s3_path: Caminho S3 (ex: s3://bucket/photos/...)
            expiration: Tempo de expiração em segundos (padrão: 1 hora)

        Returns:
            URL pré-assinada ou None em caso de erro
        """
        try:
            # Extrair bucket e key do caminho S3
            if s3_path.startswith("s3://"):
                path_parts = s3_path.replace("s3://", "").split("/", 1)
                bucket = path_parts[0]
                key = path_parts[1] if len(path_parts) > 1 else ""
            else:
                # Assumir que é apenas a key, usar bucket configurado
                bucket = self.bucket_name
                key = s3_path

            # Gerar URL pré-assinada
            url = self.s3_client.generate_presigned_url(
                "get_object", Params={"Bucket": bucket, "Key": key}, ExpiresIn=expiration
            )
            return url

        except ClientError as e:
            print(f"Erro ao gerar URL pré-assinada: {str(e)}")
            return None

    def get_public_url(self, s3_path: str) -> Optional[str]:
        """
        Gera URL pública para fotos com watermark (públicas)

        Args:
            s3_path: Caminho S3

        Returns:
            URL pública ou None
        """
        try:
            # Extrair bucket e key
            if s3_path.startswith("s3://"):
                path_parts = s3_path.replace("s3://", "").split("/", 1)
                bucket = path_parts[0]
                key = path_parts[1] if len(path_parts) > 1 else ""
            else:
                bucket = self.bucket_name
                key = s3_path

            # Construir URL pública
            if settings.s3_endpoint_url:
                # Tebi ou S3-compatible
                endpoint = settings.s3_endpoint_url.rstrip("/")
                return f"{endpoint}/{bucket}/{key}"
            else:
                # AWS S3
                return f"https://{bucket}.s3.{settings.s3_region}.amazonaws.com/{key}"

        except Exception as e:
            print(f"Erro ao gerar URL pública: {str(e)}")
            return None

    def download_file(self, s3_path: str) -> bytes:
        """
        Faz download de um arquivo do S3

        Args:
            s3_path: Caminho S3 da foto (ex: s3://bucket/photos/...)

        Returns:
            Bytes do arquivo

        Raises:
            Exception se arquivo não encontrado ou erro ao fazer download
        """
        try:
            # Extrair bucket e key
            if s3_path.startswith("s3://"):
                path_parts = s3_path.replace("s3://", "").split("/", 1)
                bucket = path_parts[0]
                key = path_parts[1] if len(path_parts) > 1 else ""
            else:
                bucket = self.bucket_name
                key = s3_path

            # Fazer download
            response = self.s3_client.get_object(Bucket=bucket, Key=key)
            return response['Body'].read()

        except ClientError as e:
            if e.response['Error']['Code'] == 'NoSuchKey':
                raise FileNotFoundError(f"Arquivo não encontrado no S3: {s3_path}")
            raise Exception(f"Erro ao fazer download do arquivo: {str(e)}")

    def delete_photo(self, s3_path: str) -> bool:
        """
        Deleta uma foto do storage

        Args:
            s3_path: Caminho S3 da foto

        Returns:
            True se deletado com sucesso, False caso contrário
        """
        try:
            # Extrair bucket e key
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

    def upload_staging(self, photo_id: UUID, file_content: bytes, filename: str) -> str:
        """
        Grava o ficheiro bruto antes do worker processar (original bytes).
        Chave: staging/{photo_id}/raw.{ext}
        """
        if not self.bucket_name:
            raise ValueError("S3 bucket não configurado")
        file_ext = filename.split(".")[-1] if "." in filename else "jpg"
        s3_key = f"staging/{photo_id}/raw.{file_ext}"
        content_length = len(file_content)
        presigned_url = self.s3_client.generate_presigned_url(
            "put_object",
            Params={
                "Bucket": self.bucket_name,
                "Key": s3_key,
                "ContentType": f"image/{file_ext}",
            },
            ExpiresIn=3600,
        )
        timeout = httpx.Timeout(300.0, connect=30.0)
        with httpx.Client(timeout=timeout) as client:
            response = client.put(
                presigned_url,
                content=file_content,
                headers={
                    "Content-Type": f"image/{file_ext}",
                    "Content-Length": str(content_length),
                },
            )
            response.raise_for_status()
        return f"s3://{self.bucket_name}/{s3_key}"

    def upload_photo_ai_input(self, token: str, file_content: bytes) -> str:
        """Entrada para edição IA assíncrona: staging/photo-ai/{token}/input.jpg"""
        if not self.bucket_name:
            raise ValueError("S3 bucket não configurado")
        s3_key = f"staging/photo-ai/{token}/input.jpg"
        content_length = len(file_content)
        presigned_url = self.s3_client.generate_presigned_url(
            "put_object",
            Params={
                "Bucket": self.bucket_name,
                "Key": s3_key,
                "ContentType": "image/jpeg",
            },
            ExpiresIn=3600,
        )
        timeout = httpx.Timeout(300.0, connect=30.0)
        with httpx.Client(timeout=timeout) as client:
            response = client.put(
                presigned_url,
                content=file_content,
                headers={
                    "Content-Type": "image/jpeg",
                    "Content-Length": str(content_length),
                },
            )
            response.raise_for_status()
        return f"s3://{self.bucket_name}/{s3_key}"

    def upload_job_output(self, job_id: str, file_content: bytes, suffix: str = "jpg") -> str:
        """Armazena resultado de job (ex.: edição IA assíncrona). Chave: jobs/{job_id}/out.{suffix}"""
        if not self.bucket_name:
            raise ValueError("S3 bucket não configurado")
        s3_key = f"jobs/{job_id}/out.{suffix}"
        content_length = len(file_content)
        presigned_url = self.s3_client.generate_presigned_url(
            "put_object",
            Params={
                "Bucket": self.bucket_name,
                "Key": s3_key,
                "ContentType": f"image/{suffix}",
            },
            ExpiresIn=3600,
        )
        timeout = httpx.Timeout(300.0, connect=30.0)
        with httpx.Client(timeout=timeout) as client:
            response = client.put(
                presigned_url,
                content=file_content,
                headers={
                    "Content-Type": f"image/{suffix}",
                    "Content-Length": str(content_length),
                },
            )
            response.raise_for_status()
        return f"s3://{self.bucket_name}/{s3_key}"
