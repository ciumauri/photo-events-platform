# Documentação Swagger/OpenAPI

Guia completo para usar a documentação interativa da API e integrar com Swagger.

## Acessar a Documentação

### Durante o Desenvolvimento
Com o backend rodando (`pnpm dev:backend` ou `uvicorn app.main:app --reload`):

- **Swagger UI (interativo)**: http://localhost:8000/docs
- **ReDoc (só leitura)**: http://localhost:8000/redoc
- **OpenAPI Schema (JSON)**: http://localhost:8000/openapi.json

### Em Produção
A documentação Swagger estará disponível em:
- `https://api.registraae.com/docs`
- `https://api.registraae.com/redoc`
- `https://api.registraae.com/openapi.json`

## Endpoints de Administração

Todos os endpoints de admin requerem autenticação como role `ADMIN`.

### Listar Usuários
```
GET /api/admin/users
```

**Query Parameters:**
- `skip` (int, padrão: 0) - Número de usuários a pular
- `limit` (int, padrão: 50, máx: 100) - Limite de usuários por página
- `role` (string, opcional) - Filtro por role: `CLIENT`, `PHOTOGRAPHER` ou `ADMIN`
- `search_email` (string, opcional) - Buscar por email (substring)

**Response:**
```json
{
  "items": [
    {
      "id": "uuid",
      "email": "user@example.com",
      "role": "CLIENT",
      "slug": null,
      "is_blocked": false,
      "block_reason": null,
      "created_at": "2024-01-01T00:00:00Z"
    }
  ],
  "total": 100,
  "skip": 0,
  "limit": 50
}
```

### Obter Usuário por ID
```
GET /api/admin/users/{user_id}
```

**Parameters:**
- `user_id` (UUID) - ID do usuário

**Response:**
```json
{
  "id": "uuid",
  "email": "user@example.com",
  "role": "ADMIN",
  "slug": "user-slug",
  "is_blocked": false,
  "block_reason": null,
  "created_at": "2024-01-01T00:00:00Z"
}
```

### Bloquear/Desbloquear Usuário
```
PATCH /api/admin/users/{user_id}
```

**Body:**
```json
{
  "is_blocked": true,
  "block_reason": "Falta de pagamento"
}
```

**Response:** Objeto `AdminUserResponse` (igual ao GET)

**Restrições:**
- Admin não pode bloquear outro admin
- Deve especificar o motivo do bloqueio

### Excluir Usuário
```
DELETE /api/admin/users/{user_id}
```

**Response:** 204 No Content

**Deleta em cascata:**
- Eventos do fotógrafo
- Fotos dos eventos
- Pedidos do usuário
- Items dos pedidos

**Restrições:**
- Não permite excluir a si mesmo
- Não permite excluir outro administrador

### Estatísticas de Armazenamento
```
GET /api/admin/storage
```

**Response:**
```json
{
  "total_users": 150,
  "total_events": 45,
  "total_photos": 3500,
  "by_photographer": [
    {
      "user_id": "uuid",
      "email": "photographer@example.com",
      "slug": "photographer-slug",
      "events_count": 5,
      "photos_count": 250
    }
  ]
}
```

## Usando o Swagger UI

### Autenticação
1. Clique no botão "Authorize" (cadeado) no topo do Swagger
2. Cole seu token JWT no campo "Value" com o prefixo `Bearer `:
   ```
   Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
   ```
3. Clique em "Authorize"

### Testando Endpoints
1. Expanda o endpoint desejado
2. Clique em "Try it out"
3. Preencha os parâmetros (se houver)
4. Clique em "Execute"
5. Veja a resposta e os status codes

## Exemplos cURL

### Listar usuários
```bash
curl -X GET "http://localhost:8000/api/admin/users?skip=0&limit=10" \
  -H "Authorization: Bearer YOUR_TOKEN"
```

### Bloquear usuário
```bash
curl -X PATCH "http://localhost:8000/api/admin/users/{user_id}" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "is_blocked": true,
    "block_reason": "Atividade suspeita"
  }'
```

### Excluir usuário
```bash
curl -X DELETE "http://localhost:8000/api/admin/users/{user_id}" \
  -H "Authorization: Bearer YOUR_TOKEN"
```

## Integração com Ferramentas Externas

### Postman
1. Em Postman, New → API
2. Selecione "Define via URL"
3. Cole: `http://localhost:8000/openapi.json` (desenvolvimento) ou `https://api.registraae.com/openapi.json` (produção)
4. Postman importará todos os endpoints automaticamente

### Swagger UI Standalone
Para usar uma instância Swagger UI separada:
```bash
docker run -p 8080:8080 swaggerapi/swagger-ui \
  -e SWAGGER_JSON=http://localhost:8000/openapi.json
```

Depois acesse: http://localhost:8080

### Code Generation
Gerar clientes/SDKs automaticamente a partir do schema OpenAPI:
```bash
# Gerar cliente Python
openapi-generator-cli generate \
  -i http://localhost:8000/openapi.json \
  -g python-requests \
  -o ./generated-client

# Gerar cliente TypeScript
openapi-generator-cli generate \
  -i http://localhost:8000/openapi.json \
  -g typescript-axios \
  -o ./generated-client
```

## Melhorias Implementadas

As seguintes melhorias foram feitas para melhor integração com Swagger:

✅ **Summaries claros** - Cada endpoint tem um resumo descritivo
✅ **Docstrings detalhadas** - Documentação completa de cada operação
✅ **Descrições de parâmetros** - Cada parâmetro tem descrição clara
✅ **Tipos bem definidos** - Response models com tipos Pydantic
✅ **Exemplos de validação** - Validações mínimas/máximas documentadas
✅ **Status codes documentados** - Respostas esperadas para cada código

## Troubleshooting

**P: A documentação não está aparecendo?**
- Certifique-se que o FastAPI está rodando
- Verifique se o swagger está habilitado (FastAPI habilita por padrão)
- Limpe o cache do navegador

**P: Token rejeitado no Swagger?**
- Verifique se o token não expirou
- Certifique-se de usar o formato correto: `Bearer YOUR_TOKEN`
- O token deve ser de um usuário com role `ADMIN` para endpoints admin

**P: Posso desabilitar Swagger em produção?**
Sim, passe `docs_url=None` ao criar a aplicação FastAPI em `main.py`

## Referências

- [FastAPI Documentation](https://fastapi.tiangolo.com/)
- [OpenAPI Specification](https://spec.openapis.org/oas/latest)
- [Swagger UI](https://swagger.io/tools/swagger-ui/)
- [ReDoc](https://github.com/Redocly/redoc)
