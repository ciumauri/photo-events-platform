# Testes - Photo Events Platform Backend

## Estrutura de Testes

Os testes estão organizados em:

- `test_models.py` - Testes para modelos SQLAlchemy (User, Event, Photo, Order, Wallet)
- `test_repositories.py` - Testes para repositórios (UserRepository, EventRepository)
- `test_services.py` - Testes para serviços (EventService)
- `test_api.py` - Testes para rotas da API (endpoints REST)
- `test_schemas.py` - Testes para schemas Pydantic (validação de dados)
- `conftest.py` - Configuração e fixtures compartilhadas

## Total de Testes

- **46 testes** criados cobrindo:
  - Modelos (11 testes)
  - Repositórios (11 testes)
  - Serviços (5 testes)
  - API (8 testes)
  - Schemas (9 testes)

## Executar Testes

```bash
# Todos os testes
pytest

# Testes específicos
pytest tests/test_models.py
pytest tests/test_api.py::TestEventsEndpoint

# Com cobertura
pytest --cov=app --cov-report=html

# Verbose
pytest -v

# Apenas testes marcados
pytest -m unit
```

## Configuração

Os testes usam SQLite em memória para velocidade. As fixtures em `conftest.py` criam:
- Banco de dados temporário
- Sessão de teste isolada
- Cliente FastAPI para testes
- Dados de exemplo (usuários, eventos, fotos)

## Nota sobre Compatibilidade

Os modelos usam tipos específicos do PostgreSQL (UUID, BYTEA). Para testes com SQLite, o `conftest.py` tenta fazer compatibilidade, mas pode haver limitações. 

**Recomendação**: Para testes completos, use um banco PostgreSQL de teste:

```bash
# Usar banco PostgreSQL de teste
export DATABASE_URL="postgresql://user:pass@localhost:5432/test_db"
pytest
```

## Cobertura

Execute com cobertura para ver quais partes do código estão testadas:

```bash
pytest --cov=app --cov-report=html
# Abra htmlcov/index.html no navegador
```

## Fixtures Disponíveis

- `db_session` - Sessão de banco de dados para cada teste
- `client` - Cliente FastAPI para testes de API
- `sample_user` - Usuário de exemplo
- `sample_photographer` - Fotógrafo de exemplo
- `sample_event` - Evento de exemplo
- `sample_photo` - Foto de exemplo

## Estrutura dos Testes

Cada arquivo de teste segue o padrão:
- Classes de teste agrupando testes relacionados
- Métodos de teste com nomes descritivos
- Uso de fixtures para dados de teste
- Assertions claras e específicas
