# Backend - Photo Events Platform

API FastAPI para a plataforma de venda de fotos de eventos.

## Stack

- FastAPI 0.109+
- Python 3.11+
- SQLAlchemy 2.0
- Alembic (migrações)
- Pydantic v2
- PostgreSQL

## Setup

1. Criar ambiente virtual:
```bash
python -m venv venv
source venv/bin/activate  # No Windows: venv\Scripts\activate
```

2. Instalar dependências:
```bash
pip install -r requirements.txt
```

3. Configurar variáveis de ambiente:
```bash
cp .env.example .env
# Editar .env com suas configurações
```

4. Executar migrações:
```bash
alembic upgrade head
```

## Desenvolvimento

Rodar servidor de desenvolvimento:
```bash
pnpm dev
# ou
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

## Estrutura

```
app/
├── api/          # Rotas/Controllers
├── core/         # Configurações (database, config, etc)
├── models/       # Modelos SQLAlchemy
├── schemas/      # Schemas Pydantic
├── repositories/ # Acesso a dados
├── services/     # Lógica de negócio
└── workers/      # Tarefas assíncronas
```

## Pagamentos (Mercado Pago + Stripe)

Ver o guia na raiz do monorepo: **[docs/INTEGRACAO_PAGAMENTOS.md](../../docs/INTEGRACAO_PAGAMENTOS.md)** (API `/api/checkout`, webhooks `/api/webhooks`, fulfillment, encaminhamento).

## Padrões

- **snake_case** para variáveis e funções
- **UUID** para IDs
- **Transações explícitas** para operações de banco
- **Services** contêm TODA lógica de negócio
- **Repositories** apenas acesso a dados
- **Logs financeiros** obrigatórios
