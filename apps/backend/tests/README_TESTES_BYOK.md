# Testes BYOK (Bring Your Own Key)

Este documento descreve os testes implementados para as funcionalidades BYOK.

## Arquivos de Teste Criados

### 1. `test_byok_endpoints.py`
Testes para os endpoints BYOK:
- `POST /api/nano-banana/validate-api-key` - Validação de API Key
- `POST /api/nano-banana/edit-image` - Edição de imagem com BYOK
- `PUT /api/auth/gemini-api-key` - Salvar API Key do usuário
- `GET /api/auth/gemini-api-key` - Obter status da API Key
- `DELETE /api/auth/gemini-api-key` - Remover API Key

### 2. `test_nano_banana_client_byok.py`
Testes para o cliente Nano Banana com funcionalidades BYOK:
- Inicialização com API Key do usuário
- Prioridade de autenticação (usuário > sistema)
- Tratamento de erros
- Safety Settings
- Redimensionamento de imagens
- Tratamento de bloqueios de segurança

### 3. `test_encryption_service.py`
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
pytest tests/test_byok_endpoints.py tests/test_nano_banana_client_byok.py tests/test_encryption_service.py -v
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
- ✅ Validação de API Key
- ✅ Edição de imagem com header `user-key`
- ✅ Edição de imagem com API Key do banco
- ✅ Edição de imagem sem API Key (erro)
- ✅ Salvar API Key do usuário
- ✅ Obter status da API Key
- ✅ Remover API Key
- ✅ Autenticação obrigatória

### Cliente Testado
- ✅ Inicialização com API Key do usuário
- ✅ Prioridade de autenticação
- ✅ Detecção de modelos Imagen
- ✅ Tratamento de modelos não disponíveis
- ✅ Safety Settings
- ✅ Redimensionamento de imagens
- ✅ Tratamento de bloqueios de segurança
- ✅ Tratamento de erros 401/403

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
