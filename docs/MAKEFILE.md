# Makefile - Guia de Uso

Este Makefile facilita o gerenciamento do projeto em modo desenvolvimento e produção.

## Desenvolvimento

### Iniciar serviços em modo desenvolvimento
```bash
make dev
```
Inicia todos os serviços com hot-reload ativado. As mudanças no código são refletidas automaticamente.

### Outros comandos de desenvolvimento
```bash
make dev-up      # Sobe os containers
make dev-down    # Para os containers
make dev-logs    # Mostra logs em tempo real
make dev-build   # Faz build das imagens
```

## Produção

### Iniciar serviços em modo produção
```bash
make prod
```
Inicia todos os serviços otimizados para produção.

### Outros comandos de produção
```bash
make prod-up     # Sobe os containers
make prod-down   # Para os containers
make prod-logs   # Mostra logs em tempo real
make prod-build  # Faz build das imagens
```

## Utilitários

```bash
make build              # Builda todas as imagens do zero
make clean              # Remove containers, volumes e imagens
make logs               # Mostra logs de todos os serviços
make shell-frontend     # Abre shell no container do frontend
make shell-backend      # Abre shell no container do backend
make migrate            # Executa migrações do banco de dados
make makemigrations    # Cria nova migração (pede nome)
```

## Exemplos de Uso

### Desenvolvimento
```bash
# Iniciar tudo em modo dev
make dev

# Ver logs do frontend
make dev-logs | grep frontend

# Parar tudo
make dev-down
```

### Produção
```bash
# Buildar e iniciar em produção
make prod

# Ver status dos containers
docker-compose ps

# Parar tudo
make prod-down
```

### Migrações
```bash
# Executar migrações pendentes
make migrate

# Criar nova migração
make makemigrations NAME="adiciona campo usuario"
```

## Diferenças entre Dev e Prod

**Desenvolvimento:**
- Hot-reload ativado (mudanças refletem automaticamente)
- Volumes montados para código local
- Debug ativado no backend
- Build mais rápido

**Produção:**
- Build otimizado
- Sem hot-reload
- Código copiado para imagem
- Melhor performance
