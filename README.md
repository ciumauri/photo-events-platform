# Photo Events Platform

Plataforma de venda de fotos de eventos com controlo financeiro por álbum (carteira do fotógrafo, comissão da plataforma).

## Stack

### Frontend
- Next.js 14+ (App Router)
- TypeScript
- TailwindCSS
- Server Actions
- Auth com JWT no cliente (tokens)

### Backend
- FastAPI
- Python 3.11+
- SQLAlchemy 2.0
- Alembic
- Pydantic v2
- JWT + refresh token

### Infraestrutura
- PostgreSQL
- Armazenamento compatível com S3 (AWS S3 / R2)
- CDN
- Pagamentos: **Mercado Pago** (PIX e cartão) e **Stripe** (cartão), com encaminhamento configurável no painel admin

## Documentação (`docs/`)

Guias técnicos e operação — ficheiros na pasta **[docs/](docs/)**:

| Documento | Conteúdo |
|-----------|----------|
| [INTEGRACAO_PAGAMENTOS.md](docs/INTEGRACAO_PAGAMENTOS.md) | Mercado Pago, Stripe, webhooks, `/api/checkout`, fulfillment, frontend |
| [PRODUCTION.md](docs/PRODUCTION.md) | HTTPS, Let's Encrypt, Nginx, CORS em produção |
| [DOCKER.md](docs/DOCKER.md) | Docker / compose |
| [MAKEFILE.md](docs/MAKEFILE.md) | Alvos `make` úteis |
| [CI_CD_SETUP.md](docs/CI_CD_SETUP.md) | CI/CD |
| [SWAGGER.md](docs/SWAGGER.md) | OpenAPI / Swagger |
| [TESTES_IMPLEMENTADOS.md](docs/TESTES_IMPLEMENTADOS.md) | Testes automatizados |
| [FINAL_NOTES.md](docs/FINAL_NOTES.md) | Notas finais / checklist |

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
docs/                  # Documentação (pagamentos, deploy, Docker, testes, …)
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

- **Auth**: Autenticação e autorização (incl. checkout convidado)
- **Álbuns / fotos**: Catálogo, upload, downloads com URL assinada
- **Orders**: Pedidos e compras
- **Checkout**: PIX/cartão via gateways configurados; ver [docs/INTEGRACAO_PAGAMENTOS.md](docs/INTEGRACAO_PAGAMENTOS.md)
- **Wallet**: Carteira e repasses ao fotógrafo
- **Webhooks**: Notificações Mercado Pago e Stripe

## Fluxo de compra (resumo)

1. Carrinho / sessão de checkout (`PhotoCheckoutSession`)
2. Cobrança no PSP (Mercado Pago ou Stripe)
3. Webhook e/ou polling → pedido pago
4. Liberação de download
5. Atualização da carteira (líquido do fotógrafo)

## Documentação da API (OpenAPI)

Com o backend em execução:

| Recurso | URL local |
|---------|-----------|
| Swagger UI | http://localhost:8000/docs |
| ReDoc | http://localhost:8000/redoc |
| OpenAPI JSON | http://localhost:8000/openapi.json |

A documentação interativa é gerada a partir das rotas FastAPI (summaries, schemas Pydantic). Mais detalhes: [docs/SWAGGER.md](docs/SWAGGER.md).

## Deploy e produção

- **Script de deploy:** `./deploy-to-production.sh`
- **Servidor, HTTPS e CORS:** [docs/PRODUCTION.md](docs/PRODUCTION.md)

## Segurança

- JWT para autenticação
- URLs assinadas para downloads
- Logs e trilhos financeiros nos fluxos de pagamento
- Originais de fotos não expostos publicamente
- Marca d’água nas pré-visualizações
