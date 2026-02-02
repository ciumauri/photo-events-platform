# 🔧 Solução: Backend não está iniciando

## 🔴 Problema Identificado

O backend está falhando ao iniciar com o erro:
```
ModuleNotFoundError: No module named 'cv2'
```

## 📋 Causa

A dependência `opencv-python` foi adicionada ao `requirements.txt`, mas o container Docker não foi reconstruído.

## ✅ Solução

### Opção 1: Rebuild do Docker (Recomendado)

```bash
# 1. Parar os containers atuais
cd /home/ciumauri/Repositories/photo-events-platform
docker-compose -f docker-compose.yml -f docker-compose.dev.yml down

# 2. Remover a imagem antiga (opcional, para limpeza)
docker rmi photo-events-platform-backend:latest

# 3. Fazer rebuild da imagem
docker-compose -f docker-compose.yml -f docker-compose.dev.yml build backend

# 4. Iniciar novamente
docker-compose -f docker-compose.yml -f docker-compose.dev.yml up -d
```

### Opção 2: Rebuild Rápido (Se o anterior demorar muito)

```bash
# Rebuild com cache (mais rápido)
docker-compose -f docker-compose.yml -f docker-compose.dev.yml build backend
docker-compose -f docker-compose.yml -f docker-compose.dev.yml up -d
```

### Opção 3: Instalar Manualmente no Container Rodando (Não Recomendado)

Se precisar de uma solução rápida:

```bash
# Acessar o container
docker-compose -f docker-compose.yml -f docker-compose.dev.yml exec backend bash

# Instalar dependência
pip install opencv-python==4.8.1.78

# Sair
exit

# Reiniciar container
docker-compose -f docker-compose.yml -f docker-compose.dev.yml restart backend
```

## 🔍 Verificar se Funcionou

```bash
# Ver status dos containers
docker-compose -f docker-compose.yml -f docker-compose.dev.yml ps

# Verificar logs
docker-compose -f docker-compose.yml -f docker-compose.dev.yml logs backend --tail 20

# Testar health check
curl http://localhost:8000/health
```

## 📝 Notas

- **opencv-python**: 4.8.1.78 - Necessária para detecção de desfoque (Laplacian variance)
- **Outras dependências necessárias** (já incluídas):
  - `pillow`: Processamento de imagens
  - `httpx`: Cliente HTTP para chamadas à API Gemini
  - `cryptography`: Para criptografia de tokens

## ⏱️ Tempo Estimado

- Opção 1 (Rebuild completo): **10-15 minutos**
- Opção 2 (Rebuild com cache): **5-10 minutos**
- Opção 3 (Manual): **2-3 minutos**

## 🎯 Próximos Passos

Após o backend estar rodando:

1. Testar endpoints básicos:
   ```bash
   curl http://localhost:8000/docs
   curl http://localhost:8000/health
   ```

2. Testar endpoints Nano Banana:
   ```bash
   curl http://localhost:8000/api/nano-banana/tokens \
     -H "Authorization: Bearer YOUR_TOKEN"
   ```

3. Verificar documentação Swagger:
   ```
   http://localhost:8000/docs
   ```

## 📚 Arquivos Relevantes

- `apps/backend/requirements.txt` - Dependências Python
- `apps/backend/Dockerfile` - Definição da imagem Docker
- `docker-compose.dev.yml` - Configuração de desenvolvimento
- `apps/backend/app/services/quality_filter_service.py` - Usa cv2

## ❓ FAQ

**P: Por que o rebuild demora tanto?**
R: OpenCV precisa ser compilado do source code. A primeira vez é lenta, mas é feito uma única vez.

**P: Posso usar opencv-python-headless?**
R: Sim! Se quiser uma versão mais leve sem suporte a GUI:
```bash
# Em requirements.txt
opencv-python-headless==4.8.1.78
```

**P: Qual é o motivo de usar OpenCV?**
R: É necessário para:
- Detecção de desfoque (Laplacian variance)
- Processamento de imagens
- Cálculo de métricas de qualidade

---

**Status**: 🟡 Pendente de rebuild do Docker
**Último Update**: 2026-02-02
**Commit**: 5f4a96e (Adicionar opencv-python)
