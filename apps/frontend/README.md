# Frontend - Photo Events Platform

Frontend Next.js para a plataforma de venda de fotos de eventos.

## Stack

- Next.js 14+ (App Router)
- TypeScript
- TailwindCSS
- Server Actions

## Setup

1. Instalar dependências (do diretório raiz do monorepo):
```bash
pnpm install
```

## Desenvolvimento

Rodar servidor de desenvolvimento:
```bash
pnpm dev
# ou
pnpm dev:frontend
```

O servidor estará disponível em [http://localhost:3000](http://localhost:3000)

## Estrutura

```
app/           # App Router do Next.js
components/    # Componentes React reutilizáveis
actions/       # Server Actions
services/      # Serviços de API
lib/           # Utilitários e helpers
```

## Padrões

- **camelCase** para variáveis e funções
- **TypeScript** obrigatório
- **Server Actions** para mutações
- **Cookies HTTPOnly** para autenticação
