# Docker Setup - Photo Events Platform

Este projeto está configurado para rodar completamente no Docker usando Docker Compose.

## Pré-requisitos

- Docker 20.10+
- Docker Compose 2.0+

## Configuração Inicial

1. **Criar arquivo `.env`** na raiz do projeto (baseado no exemplo abaixo):

```bash
# Database
POSTGRES_USER=photo_events_user
POSTGRES_PASSWORD=photo_events_password
POSTGRES_DB=photo_events
POSTGRES_PORT=5432

# Backend
BACKEND_PORT=8000
SECRET_KEY=your-secret-key-change-in-production-use-a-secure-random-string
DEBUG=false

# S3 Storage (AWS S3 ou R2)
S3_ENDPOINT_URL=
S3_ACCESS_KEY_ID=
S3_SECRET_ACCESS_KEY=
S3_BUCKET_NAME=
S3_REGION=us-east-1

# Payment Provider
MERCADO_PAGO_ACCESS_TOKEN=
MERCADO_PAGO_PUBLIC_KEY=

# CORS
CORS_ORIGINS=http://localhost:3000,http://frontend:3000

# Frontend
FRONTEND_PORT=3000
NEXT_PUBLIC_API_URL=http://localhost:8000
```

## Comandos

### Iniciar todos os serviços

```bash
docker-compose up -d
```

### Ver logs

```bash
# Todos os serviços
docker-compose logs -f

# Apenas backend
docker-compose logs -f backend

# Apenas frontend
docker-compose logs -f frontend

# Apenas banco de dados
docker-compose logs -f postgres
```

### Parar todos os serviços

```bash
docker-compose down
```

### Parar e remover volumes (⚠️ apaga dados do banco)

```bash
docker-compose down -v
```

### Rebuild após mudanças no código

```bash
docker-compose up -d --build
```

### Executar migrações do banco

```bash
# As migrações são executadas automaticamente ao iniciar o backend
# Para executar manualmente:
docker-compose exec backend alembic upgrade head
```

### Criar nova migração

```bash
docker-compose exec backend alembic revision --autogenerate -m "descrição da migração"
```

### Acessar o banco de dados

```bash
docker-compose exec postgres psql -U photo_events_user -d photo_events
```

## Serviços

- **Frontend**: http://localhost:3000
- **Backend API**: http://localhost:8000
- **PostgreSQL**: localhost:5432

## Health Checks

Todos os serviços têm health checks configurados:
- Backend: http://localhost:8000/health
- Frontend: http://localhost:3000
- PostgreSQL: pg_isready

## Desenvolvimento

Para desenvolvimento com hot-reload, o backend está configurado para recarregar automaticamente quando há mudanças no código (volume montado).

## Produção

Para produção, use o script `deploy-to-production.sh` e o Compose `docker-compose.photo-events.yml`.

**Documentação detalhada de produção (HTTPS, certificados, CORS):** **[PRODUCTION.md](PRODUCTION.md)** — contém o que foi feito no servidor e como repetir ou corrigir se certificado expirar ou erro de CORS voltar.

Resumo do que considerar:
1. Usar variáveis de ambiente seguras (`.env` no servidor)
2. HTTPS/SSL: Certbot no host, Nginx com certificados em `/etc/letsencrypt` (ver PRODUCTION.md)
3. **CORS:** não configurar headers CORS no Nginx do host; deixar apenas o backend (FastAPI) enviar CORS
4. Configurar backup automático do PostgreSQL
5. Nginx no host como proxy reverso para os containers (portas 80/443 → 8001)
