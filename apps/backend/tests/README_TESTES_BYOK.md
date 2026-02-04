# Testes BYOK (Bring Your Own Key)

Este documento descreve os testes implementados para as funcionalidades BYOK.

## Arquivos de Teste Criados

### 1. `test_byok_endpoints.py`
Testes para os endpoints BYOK:
- `PUT /api/auth/gemini-api-key` - Salvar API Key do usuário
- `GET /api/auth/gemini-api-key` - Obter status da API Key
- `DELETE /api/auth/gemini-api-key` - Remover API Key

### 2. `test_encryption_service.py`
Testes para serviço de criptografia:
- Criptografia e descriptografia de API Keys
- Round-trip (criptografar -> descriptografar)
- Tratamento de valores vazios
- Validação de chaves inválidas

## Como Executar os Testes

### Executar todos os testes
```bash
cd apps/backend
pytest
```

### Executar apenas testes BYOK
```bash
pytest tests/test_byok_endpoints.py tests/test_encryption_service.py -v
```

### Executar com cobertura
```bash
pytest --cov=app --cov-report=html tests/
```

### Executar testes específicos
```bash
# Apenas validação de API Key
pytest tests/test_byok_endpoints.py::TestValidateApiKeyEndpoint -v

# Apenas edição de imagem
pytest tests/test_byok_endpoints.py::TestEditImageEndpoint -v

# Apenas endpoints de autenticação
pytest tests/test_byok_endpoints.py::TestGeminiApiKeyAuthEndpoints -v
```

## Cobertura de Testes

### Endpoints Testados
- ✅ Salvar API Key do usuário
- ✅ Obter status da API Key
- ✅ Remover API Key
- ✅ Autenticação obrigatória

### Serviços Testados
- ✅ Criptografia de API Keys
- ✅ Descriptografia de API Keys
- ✅ Validação de chaves

## Notas Importantes

1. **Mocks**: Os testes usam mocks para evitar chamadas reais à API do Google Gemini
2. **Isolamento**: Cada teste é isolado e não depende de outros
3. **Fixtures**: Usa fixtures do `conftest.py` para setup comum
4. **Cobertura**: Os testes cobrem casos de sucesso e erro

## Próximos Passos

Para aumentar a cobertura:
1. Adicionar testes de integração end-to-end
2. Testar cenários de concorrência
3. Testar limites de tamanho de imagem
4. Testar diferentes formatos de imagem
5. Testar timeout e retry logic
