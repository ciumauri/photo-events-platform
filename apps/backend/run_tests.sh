#!/bin/bash

# Script para executar testes do Nano Banana

set -e

echo "🧪 Executando testes do Nano Banana..."
echo ""

# Verificar se pytest está instalado
if ! command -v pytest &> /dev/null; then
    echo "❌ pytest não encontrado. Instale com:"
    echo "   pip install -r requirements-test.txt"
    exit 1
fi

# Executar testes com cobertura
echo "📊 Testes com cobertura de código..."
pytest tests/test_quality_filter_service.py \
        tests/test_nano_banana_service.py \
        tests/test_nano_banana_endpoints.py \
        --cov=app \
        --cov-report=html \
        --cov-report=term-missing \
        --verbose

echo ""
echo "✅ Testes completos!"
echo ""
echo "📈 Relatório de cobertura gerado em: htmlcov/index.html"
