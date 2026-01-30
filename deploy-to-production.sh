#!/bin/bash
# Script para configurar e fazer deploy do Photo Events Platform no servidor
# Uso: ./deploy-to-production.sh

set -e

# Configurações
PROD_SERVER="root@64.23.143.175"
REPO_URL="git@github.com:ciumauri/photo-events-platform.git"
REPO_PATH="/opt/repositories/photo-events-platform"

echo "🚀 Configurando Photo Events Platform no servidor..."
echo "📦 Repositório: $REPO_URL"
echo "📁 Caminho: $REPO_PATH"
echo ""

# Conectar no servidor e executar setup
ssh $PROD_SERVER << 'EOF'
set -e

# Reaplicar variáveis dentro do shell remoto (heredoc quoted não expande localmente)
REPO_PATH="/opt/repositories/photo-events-platform"

echo "📋 Criando diretório..."
mkdir -p /opt/repositories
cd /opt/repositories

# Adicionar GitHub ao known_hosts
if ! grep -q "github.com" ~/.ssh/known_hosts 2>/dev/null; then
    echo "🔑 Adicionando GitHub ao known_hosts..."
    ssh-keyscan github.com >> ~/.ssh/known_hosts 2>/dev/null || true
fi

# Clonar repositório se não existir
if [ ! -d "photo-events-platform" ]; then
    echo "📥 Clonando repositório..."
    # Tentar clonar (pode precisar de autenticação se for privado)
    if ! git clone https://github.com/ciumauri/photo-events-platform.git 2>&1; then
        echo ""
        echo "⚠️  Erro ao clonar repositório!"
        echo "   O repositório pode ser privado ou requer autenticação."
        echo ""
        echo "📝 Opções:"
        echo "   1. Tornar o repositório público temporariamente"
        echo "   2. Configurar token GitHub no servidor:"
        echo "      export GITHUB_TOKEN=seu_token"
        echo "      git clone https://\${GITHUB_TOKEN}@github.com/ciumauri/photo-events-platform.git"
        echo "   3. Configurar chave SSH no servidor"
        echo ""
        echo "   Ou copie os arquivos manualmente para: $REPO_PATH"
        exit 1
    fi
    echo "✅ Repositório clonado com sucesso"
else
    echo "🔄 Repositório já existe, atualizando..."
    cd photo-events-platform
    # Remover arquivos não rastreados que impedem o pull (ex.: start.sh criado no servidor)
    rm -f apps/backend/start.sh 2>/dev/null || true
    git pull origin master || git pull origin main || git pull || true
fi

cd $REPO_PATH

# Verificar se docker-compose.photo-events.yml existe
if [ ! -f "docker-compose.photo-events.yml" ]; then
    echo "❌ Erro: docker-compose.photo-events.yml não encontrado!"
    echo "   Verifique se o arquivo existe no repositório."
    exit 1
fi

# Criar .env se não existir
if [ ! -f ".env" ]; then
    echo "📝 Criando .env a partir de .env.example..."
    if [ -f ".env.example" ]; then
        cp .env.example .env
        echo "⚠️  IMPORTANTE: Configure o arquivo .env antes de continuar!"
        echo "   nano $REPO_PATH/.env"
    else
        echo "⚠️  .env.example não encontrado. Criando .env básico..."
        cat > .env << 'ENVEOF'
# Database
PHOTO_EVENTS_POSTGRES_USER=photo_events_user
PHOTO_EVENTS_POSTGRES_PASSWORD=CHANGE_ME_STRONG_PASSWORD
PHOTO_EVENTS_POSTGRES_DB=photo_events
PHOTO_EVENTS_POSTGRES_PORT=5433

# Backend
PHOTO_EVENTS_BACKEND_PORT=8001
PHOTO_EVENTS_SECRET_KEY=CHANGE_ME_STRONG_SECRET_KEY
PHOTO_EVENTS_DEBUG=false

# S3
PHOTO_EVENTS_S3_ENDPOINT_URL=
PHOTO_EVENTS_S3_ACCESS_KEY_ID=
PHOTO_EVENTS_S3_SECRET_ACCESS_KEY=
PHOTO_EVENTS_S3_BUCKET_NAME=
PHOTO_EVENTS_S3_REGION=us-east-1

# Mercado Pago
PHOTO_EVENTS_MERCADO_PAGO_ACCESS_TOKEN=
PHOTO_EVENTS_MERCADO_PAGO_PUBLIC_KEY=

# CORS
PHOTO_EVENTS_CORS_ORIGINS=http://localhost:3000
ENVEOF
        echo "✅ .env criado. Configure antes de continuar!"
    fi
    exit 0
fi

echo "🔨 Fazendo build e iniciando containers..."
# Usar docker compose (plugin) quando disponível; fallback para docker-compose antigo
if command -v docker-compose >/dev/null 2>&1; then
  DC="docker-compose"
else
  DC="docker compose"
fi

$DC -f docker-compose.photo-events.yml down 2>/dev/null || true
$DC -f docker-compose.photo-events.yml up -d --build

echo "⏳ Aguardando containers iniciarem..."
sleep 15

echo "📊 Status dos containers:"
$DC -f docker-compose.photo-events.yml ps

echo ""
echo "✅ Deploy concluído!"
echo "📝 Para ver logs: cd $REPO_PATH && $DC -f docker-compose.photo-events.yml logs -f"
echo "🏥 Health check: curl http://localhost:8001/health"

EOF

echo ""
echo "✅ Script executado com sucesso!"
echo ""
echo "⚠️  PRÓXIMOS PASSOS:"
echo "   1. Configure o arquivo .env no servidor:"
echo "      ssh $PROD_SERVER 'nano $REPO_PATH/.env'"
echo ""
echo "   2. Após configurar, execute novamente este script ou:"
echo "      ssh $PROD_SERVER 'cd $REPO_PATH && docker-compose -f docker-compose.photo-events.yml up -d --build'"
