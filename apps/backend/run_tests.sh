#!/bin/bash

# Script para executar testes do backend

set -e

echo "🧪 Executando testes..."
echo ""

if ! command -v pytest &> /dev/null; then
    echo "❌ pytest não encontrado. Instale com: pip install -r requirements.txt"
    exit 1
fi

echo "📊 Testes com cobertura..."
pytest tests/test_quality_filter_service.py \
       tests/test_byok_endpoints.py \
       tests/test_auth_api.py \
       --cov=app \
       --cov-report=html \
       --cov-report=term-missing \
       --verbose \
       -x

echo ""
echo "✅ Testes completos!"
echo ""
echo "📈 Relatório de cobertura gerado em: htmlcov/index.html"
