#!/bin/bash
set -e
echo "🔄 Rodando migrações..."
# Usar pacote alembic instalado (evita conflito com pasta ./alembic do projeto)
export PYTHONPATH="/usr/local/lib/python3.11/site-packages:${PYTHONPATH:-}"
alembic upgrade head
echo "🚀 Iniciando servidor..."
unset PYTHONPATH
exec uvicorn app.main:app --host 0.0.0.0 --port 8000 --timeout-keep-alive 300
