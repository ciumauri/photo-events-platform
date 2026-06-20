FROM node:20-alpine AS base

# Instalar pnpm
RUN corepack enable && corepack prepare pnpm@latest --activate

FROM base AS deps
WORKDIR /app

# Copiar arquivos de dependências do workspace
COPY package.json pnpm-lock.yaml* pnpm-workspace.yaml ./
COPY apps/frontend/package.json ./apps/frontend/
COPY tsconfig.json ./

# Instalar dependências
RUN pnpm install --frozen-lockfile

FROM base AS builder
WORKDIR /app

ARG NEXT_PUBLIC_STORAGE_CDN_HOST=cdn.registraae.com
ENV NEXT_PUBLIC_STORAGE_CDN_HOST=$NEXT_PUBLIC_STORAGE_CDN_HOST

# Copiar dependências
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/apps/frontend/node_modules ./apps/frontend/node_modules

# Copiar código
COPY package.json pnpm-lock.yaml* pnpm-workspace.yaml ./
COPY tsconfig.json ./
COPY apps/frontend ./apps/frontend

# Build da aplicação
RUN pnpm --filter frontend build

FROM base AS runner
WORKDIR /app

ENV NODE_ENV production

# Instalar wget para healthcheck
RUN apk add --no-cache wget

# Criar usuário não-root
RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs

# Copiar arquivos necessários do build standalone
COPY --from=builder --chown=nextjs:nodejs /app/apps/frontend/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/apps/frontend/.next/static ./apps/frontend/.next/static
# Criar pasta public e copiar se existir
RUN mkdir -p ./apps/frontend/public
COPY --from=builder --chown=nextjs:nodejs /app/apps/frontend/public ./apps/frontend/public

USER nextjs

EXPOSE 3000

ENV PORT 3000
ENV HOSTNAME "0.0.0.0"

CMD ["node", "apps/frontend/server.js"]
