#!/bin/bash

# Script para corrigir o backend - Adiciona dependências e reconstrói

set -e

echo "🔧 Corrigindo Backend - Nano Banana"
echo "===================================="
echo ""

cd "$(dirname "$0")"

echo "1️⃣  Parando containers..."
docker-compose -f docker-compose.yml -f docker-compose.dev.yml down

echo ""
echo "2️⃣  Fazendo rebuild da imagem backend..."
echo "   ⏳ Isso pode levar alguns minutos..."
docker-compose -f docker-compose.yml -f docker-compose.dev.yml build backend

echo ""
echo "3️⃣  Iniciando containers..."
docker-compose -f docker-compose.yml -f docker-compose.dev.yml up -d

echo ""
echo "4️⃣  Aguardando backend ficar pronto..."
sleep 5

echo ""
echo "5️⃣  Verificando status..."
docker-compose -f docker-compose.yml -f docker-compose.dev.yml ps

echo ""
echo "6️⃣  Testando health check..."
if curl -s http://localhost:8000/health > /dev/null 2>&1; then
    echo "✅ Backend está respondendo!"
    echo ""
    echo "Serviços disponíveis:"
    echo "  - API: http://localhost:8000"
    echo "  - Swagger: http://localhost:8000/docs"
    echo "  - ReDoc: http://localhost:8000/redoc"
    echo ""
    echo "🎉 Backend restaurado com sucesso!"
else
    echo "⚠️  Backend ainda está iniciando, aguarde mais um pouco..."
    echo "   Execute: docker-compose -f docker-compose.yml -f docker-compose.dev.yml logs backend"
fi
