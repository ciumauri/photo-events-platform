# Armazenamento de Fotos

A fábrica em `app/services/storage_factory.py` escolhe o cliente S3 sem acoplar o código a um provedor.

## Variáveis principais (Cloudflare R2)

Mesmos nomes que no **tubequant** (`R2_ACCOUNT_ID`, chaves, bucket). O cliente boto3 usa `service_name="s3"`, `region_name="auto"` e `https://{R2_ACCOUNT_ID}.r2.cloudflarestorage.com`.

```bash
STORAGE_PROVIDER=auto   # ou r2

R2_ACCOUNT_ID=...
R2_ACCESS_KEY_ID=...
R2_SECRET_ACCESS_KEY=...
R2_BUCKET_NAME=registraae-r2

# Opcional: domínio público (r2.dev / custom domain) para thumbnail/watermark em preview.
# Deixe vazio até o DNS apontar para o R2 — se apontar para Vercel/outro host, as imagens quebram (404).
STORAGE_PUBLIC_BASE_URL=
```

### Domínio customizado (ex.: `cdn.registraae.com`)

1. Cloudflare → **R2** → bucket → **Settings** → **Public access** → **Custom Domains** → adicionar `cdn.registraae.com`.
2. Confirmar que o DNS do subdomínio é gerenciado pela Cloudflare (CNAME para o R2, **não** registro na Vercel).
3. Testar no browser: `https://cdn.registraae.com/photos/.../thumbnail.jpg` deve devolver a imagem, não `DEPLOYMENT_NOT_FOUND`.
4. Só então definir `STORAGE_PUBLIC_BASE_URL=https://cdn.registraae.com` no backend e `NEXT_PUBLIC_STORAGE_CDN_HOST=cdn.registraae.com` no frontend (Vercel).

`GENERATED_IMAGES_STORAGE_PATH` / `GENERATED_VIDEOS_STORAGE_PATH` existem no settings por alinhar ao tubequant; o upload de fotos da plataforma não usa disco local para isso.

### Ordem em `STORAGE_PROVIDER=auto`

1. **R2** — as quatro variáveis acima (igual ao tubequant `apps/api/.env.example`)
2. **S3-compatible** — se `S3_ENDPOINT_URL` estiver definido (ex.: MinIO)
3. **AWS S3** — sem endpoint customizado

Com R2 completo, `S3_ENDPOINT_URL` vazio é o esperado.

## AWS ou MinIO (opcional)

```bash
STORAGE_PROVIDER=aws
S3_ACCESS_KEY_ID=...
S3_SECRET_ACCESS_KEY=...
S3_BUCKET_NAME=...
S3_REGION=us-east-1
```

```bash
STORAGE_PROVIDER=s3_compatible
S3_ENDPOINT_URL=https://minio.exemplo.com:9000
S3_ACCESS_KEY_ID=...
S3_SECRET_ACCESS_KEY=...
S3_BUCKET_NAME=...
S3_REGION=us-east-1
```

## Estrutura no bucket

```
photos/{album_safe}/{photo_id}/original.jpg
photos/{album_safe}/{photo_id}/watermark.jpg
photos/{album_safe}/{photo_id}/thumbnail.jpg
staging/{photo_id}/raw.{ext}
```

### Derivados (preview)

- **original.jpg** — ficheiro completo após IA (se ativa).
- **watermark.jpg** — só para demonstração no site: maior lado ~1680px, JPEG ~70, progressive; costuma ser **menor em MB** que o original.
- **thumbnail.jpg** — grelha: ~480px, JPEG mais comprimido.

Com **Celery**, o worker grava original + thumbnail e faz `commit` antes da marca d’água pesada, para a API já devolver URL da miniatura; o front faz *polling* enquanto `processing_status` for `pending`/`processing`.

## `StorageService`

`app/services/storage_service.py`: **upload com `put_object(Body=bytes)`** para garantir `Content-Length` no R2 (evita `MissingContentLength` com `upload_fileobj` atrás de alguns proxies). Leituras: `get_presigned_url`; `get_public_url` usa `STORAGE_PUBLIC_BASE_URL` quando definido.

## TLS / `SSLV3_ALERT_HANDSHAKE_FAILURE` (R2)

O alerta menciona “SSLv3” por convenção do OpenSSL; na prática é **falha no handshake** (SNI, suites, CA, OpenSSL antigo). O código:

- Arranque: `ensure_default_ca_bundle()` (`app/core/ssl_bundle.py`) define `SSL_CERT_FILE` / `REQUESTS_CA_BUNDLE` com **certifi** se ainda não estiverem definidos.
- Cliente S3: `verify=certifi.where()` no boto3 (R2, AWS e S3-compatible) para forçar o bundle Mozilla nas ligações HTTPS.
- Docker: imagem `python:3.11-slim-bookworm`, pacotes `ca-certificates` e `openssl`, `update-ca-certificates`.
- Dependências: `certifi` e `urllib3` 2.x (melhor TLS que stacks antigas).

**Diagnóstico rápido (como no host / Mint):**

```bash
curl -vI "https://SEU_R2_ACCOUNT_ID.r2.cloudflarestorage.com"
```

- Se **curl falhar**: rede, propagação DNS/SSL do bucket (esperar alguns minutos após criar recurso novo) ou `sudo apt install --reinstall ca-certificates && sudo update-ca-certificates`.
- Se **curl OK** e Python falhar: `pip install -U urllib3 certifi boto3` no venv e reconstruir a imagem Docker sem cache.

## Segurança

- Originais: URL pré-assinada.
- Watermark público: configure domínio R2 público + `STORAGE_PUBLIC_BASE_URL`.

## Nota sobre `.env` do frontend

Chaves R2 só são lidas pelo **backend** (`apps/backend/.env` ou variáveis do Docker do serviço API/worker). O ficheiro `apps/frontend/.env` não deve conter segredos de storage.

A variável `GENERATED_IMAGES_STORAGE_PATH` pertence ao projeto **tubequant** (imagens geradas em disco); **não** é usada neste backend — pode remover do `.env` para evitar confusão.
