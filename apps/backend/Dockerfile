FROM python:3.11-slim

WORKDIR /app

# Instalar dependências do sistema
RUN apt-get update && apt-get install -y \
    gcc \
    g++ \
    cmake \
    build-essential \
    postgresql-client \
    libfreetype6-dev \
    libjpeg-dev \
    zlib1g-dev \
    fonts-dejavu-core \
    libopenblas-dev \
    liblapack-dev \
    libx11-dev \
    libgtk-3-dev \
    python3-dev \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Copiar requirements
COPY requirements.txt .

# Instalar dependências Python
RUN pip install --no-cache-dir -r requirements.txt

# Copiar código da aplicação (start.sh explícito para garantir no container)
COPY start.sh ./start.sh
RUN chmod +x ./start.sh
COPY . .
RUN chmod +x /app/start.sh 2>/dev/null || true

# Expor porta
EXPOSE 8000

# Verificar instalação do alembic
RUN python -c "import alembic; print('Alembic instalado:', alembic.__version__)" || echo "Alembic não encontrado"

# Comando padrão
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
