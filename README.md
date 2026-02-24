# Photo Events Platform

Plataforma de venda de fotos de eventos com controle financeiro por evento.

## Stack

### Frontend
- Next.js 14+ (App Router)
- TypeScript
- TailwindCSS
- Server Actions
- Auth via Cookies HTTPOnly

### Backend
- FastAPI
- Python 3.11+
- SQLAlchemy 2.0
- Alembic
- Pydantic v2
- JWT + Refresh Token

### Infraestrutura
- PostgreSQL
- S3 Compatible (AWS S3 / R2)
- CDN
- Mercado Pago ou Pagar.me

## Estrutura do Projeto

```
apps/
├── frontend/          # Next.js App
│   ├── app/
│   ├── components/
│   ├── actions/
│   ├── services/
│   └── lib/
└── backend/           # FastAPI App
    └── app/
        ├── api/
        ├── core/
        ├── models/
        ├── schemas/
        ├── repositories/
        ├── services/
        └── workers/
```

## Setup

### Pré-requisitos
- Node.js 18+
- pnpm 8+
- Python 3.11+
- PostgreSQL

### Instalação

1. Instalar dependências do frontend:
```bash
pnpm install
```

2. Configurar ambiente do backend:
```bash
cd apps/backend
python -m venv venv
source venv/bin/activate  # No Windows: venv\Scripts\activate
pip install -r requirements.txt
```

3. Configurar variáveis de ambiente:
```bash
cp .env.example .env
# Editar .env com suas configurações
```

### Desenvolvimento

Rodar frontend e backend simultaneamente:
```bash
pnpm dev
```

Rodar apenas frontend:
```bash
pnpm dev:frontend
```

Rodar apenas backend:
```bash
pnpm dev:backend
```

## Módulos

- **Auth**: Autenticação e autorização
- **Events**: Gerenciamento de eventos
- **Photos**: Upload e gerenciamento de fotos
- **Orders**: Pedidos e compras
- **Wallet**: Carteira por evento
- **Webhooks**: Integração com gateways de pagamento

## Fluxo de Compra

1. Pedido criado
2. Pagamento
3. Webhook
4. Liberação download
5. Wallet atualizada

## Documentação da API

A API FastAPI possui documentação automática gerada via OpenAPI/Swagger:

### Acessar Swagger UI
Durante o desenvolvimento, com o backend rodando:
```
http://localhost:8000/docs
```

### Acessar ReDoc
Documentação alternativa em formato ReDoc:
```
http://localhost:8000/redoc
```

### Schema OpenAPI JSON
Para integrar com ferramentas externas:
```
http://localhost:8000/openapi.json
```

**Observação**: A documentação é gerada automaticamente a partir das docstrings e anotações de tipo das funções do FastAPI. Todas as melhorias na documentação (summaries, descrições de parâmetros, etc.) são refletidas automaticamente na interface Swagger.

## Deploy e produção

- **Script de deploy:** `./deploy-to-production.sh` (configura e sobe o projeto no servidor).
- **HTTPS, certificados e CORS em produção:** ver **[PRODUCTION.md](PRODUCTION.md)** — descreve o que foi configurado no servidor (Let's Encrypt, Nginx no host, CORS) e como corrigir se HTTPS ou CORS voltarem a falhar.

## Segurança

- JWT para autenticação
- URLs assinadas para downloads
- Logs financeiros obrigatórios
- Fotos originais nunca públicas
- Watermark aplicado no upload
