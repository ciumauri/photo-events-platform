# Relatório de Cobertura de Testes - Backend

## 📊 Resumo Executivo

**Total de Testes:** 46 testes  
**Status:** ✅ Todos os testes passando

### Cobertura Atual

Com base na análise do código e do arquivo `status.json` de cobertura:

| Módulo | Cobertura | Status |
|--------|-----------|--------|
| **Modelos** | ✅ 100% | Completo |
| **Repositórios** | ⚠️ ~67% | Parcial |
| **Serviços** | ⚠️ ~20% | Incompleto |
| **API Endpoints** | ⚠️ ~30% | Incompleto |
| **Schemas** | ⚠️ ~60% | Parcial |
| **Core (Auth, Config)** | ⚠️ ~25% | Incompleto |

---

## ✅ Módulos com Cobertura Completa

### 1. Modelos (Models) - 100% ✅
- ✅ `User` - 3 testes
- ✅ `Event` - 3 testes
- ✅ `Photo` - 2 testes
- ✅ `Order` - 3 testes
- ✅ `Wallet` - 2 testes

**Total:** 11 testes cobrindo criação, relacionamentos, valores padrão e constraints.

### 2. Repositórios - Parcialmente Coberto

#### ✅ `UserRepository` - 100%
- ✅ `get_by_id` - 2 testes (sucesso e não encontrado)
- ✅ `get_by_email` - 2 testes (sucesso e não encontrado)
- ✅ `create` - 1 teste

#### ✅ `EventRepository` - 100%
- ✅ `get_by_id` - 2 testes
- ✅ `get_all` - 1 teste
- ✅ `get_all_with_pagination` - 1 teste
- ✅ `get_by_photographer` - 1 teste
- ✅ `create` - 1 teste

#### ❌ `PhotoRepository` - 0%
**Faltam testes para:**
- `get_by_id`
- `get_by_event`
- `create`
- `delete`

### 3. Serviços - Cobertura Muito Baixa

#### ✅ `EventService` - 100%
- ✅ `get_event` - 2 testes
- ✅ `list_events` - 1 teste
- ✅ `list_events_with_pagination` - 1 teste
- ✅ `create_event` - 1 teste
- ✅ `_get_photo_count` - testado indiretamente

#### ❌ `AuthService` - 0% (16 statements missing)
**Faltam testes para:**
- `register_user` - registro de novo usuário
- `register_user` - erro quando email já existe
- `authenticate_user` - login com credenciais válidas
- `authenticate_user` - erro com email inválido
- `authenticate_user` - erro com senha inválida
- `get_user_by_id` - obter usuário por ID

#### ❌ `PhotoService` - 0%
**Faltam testes para:**
- `upload_photo` - upload bem-sucedido
- `upload_photo` - erro quando evento não existe
- `upload_photo` - erro quando evento não pertence ao fotógrafo
- `get_photo` - obter foto por ID
- `list_photos_by_event` - listar fotos de um evento
- `delete_photo` - deletar foto com sucesso
- `delete_photo` - erro quando foto não existe
- `delete_photo` - erro quando foto não pertence ao fotógrafo

#### ❌ `OrderService` - 0%
**Faltam testes para:**
- `create_order` - criar pedido para usuário autenticado
- `create_guest_order` - criar pedido como convidado (email existente)
- `create_guest_order` - criar pedido como convidado (novo usuário)
- `create_guest_order` - erro quando foto não existe
- `_get_or_create_user_by_email` - obter usuário existente
- `_get_or_create_user_by_email` - criar novo usuário
- `_generate_temp_password` - gerar senha temporária
- `get_order_by_id` - obter pedido por ID
- `update_order_status` - atualizar status do pedido

#### ❌ `EmailService` - 0%
**Faltam testes para:**
- `send_welcome_email` - enviar email de boas-vindas (novo usuário)
- `send_welcome_email` - enviar email de boas-vindas (usuário existente)
- `send_welcome_email` - erro quando SendGrid não configurado
- `send_purchase_confirmation` - enviar confirmação de compra
- `_generate_temp_password` - gerar senha temporária

#### ❌ `StorageService` - 0%
**Faltam testes para:**
- `upload_photo` - upload bem-sucedido
- `upload_photo` - erro quando bucket não configurado
- `upload_photo` - erro de conexão com S3
- `get_presigned_url` - gerar URL pré-assinada
- `delete_photo` - deletar foto do storage

#### ❌ `WatermarkService` - 0%
**Faltam testes para:**
- `apply_watermark` - aplicar marca d'água em imagem
- `apply_watermark` - tratamento de diferentes formatos de imagem
- `apply_watermark` - tratamento de erro ao carregar fonte

### 4. API Endpoints - Cobertura Muito Baixa

#### ✅ `Events API` - ~70% (3 statements missing)
- ✅ `GET /api/events` - listar eventos (vazio)
- ✅ `GET /api/events` - listar eventos (com dados)
- ✅ `GET /api/events` - paginação
- ✅ `GET /api/events/{id}` - obter evento por ID
- ✅ `GET /api/events/{id}` - erro quando não encontrado
- ✅ `GET /api/events/{id}` - erro com UUID inválido
- ❌ `POST /api/events` - criar evento (faltando)
- ❌ `PUT /api/events/{id}` - atualizar evento (faltando)

#### ❌ `Auth API` - 0% (11 statements missing)
**Faltam testes para:**
- `POST /api/auth/register` - registro bem-sucedido
- `POST /api/auth/register` - erro quando email já existe
- `POST /api/auth/register` - erro de validação
- `POST /api/auth/login` - login bem-sucedido
- `POST /api/auth/login` - erro com credenciais inválidas
- `GET /api/auth/me` - obter usuário autenticado
- `GET /api/auth/me` - erro quando não autenticado

#### ❌ `Photos API` - 0%
**Faltam testes para:**
- `POST /api/photos/upload/{event_id}` - upload bem-sucedido
- `POST /api/photos/upload/{event_id}` - erro quando não é fotógrafo
- `POST /api/photos/upload/{event_id}` - erro com arquivo inválido
- `GET /api/photos/event/{event_id}` - listar fotos do evento
- `GET /api/photos/{photo_id}` - obter foto por ID
- `DELETE /api/photos/{photo_id}` - deletar foto
- `DELETE /api/photos/{photo_id}` - erro quando não é dono

#### ❌ `Orders API` - 0%
**Faltam testes para:**
- `POST /api/orders/` - criar pedido autenticado
- `POST /api/orders/guest` - criar pedido como convidado
- `POST /api/orders/guest` - criar pedido com novo usuário
- `GET /api/orders/{order_id}` - obter pedido
- `GET /api/orders/{order_id}` - erro quando não autorizado

### 5. Schemas - Cobertura Parcial

#### ✅ `User Schemas` - 100%
- ✅ `UserBase`
- ✅ `UserCreate`
- ✅ `UserResponse`
- ✅ `UserLogin`

#### ✅ `Event Schemas` - 100%
- ✅ `EventBase`
- ✅ `EventBase` (status padrão)
- ✅ `EventCreate`
- ✅ `EventResponse`
- ✅ `EventResponse.from_model`

#### ❌ `Photo Schemas` - 0%
**Faltam testes para:**
- `PhotoResponse`
- `PhotoUploadResponse`

#### ❌ `Order Schemas` - 0%
**Faltam testes para:**
- `OrderItemCreate`
- `OrderCreate`
- `GuestOrderCreate`
- `OrderItemResponse`
- `OrderResponse`

### 6. Core - Cobertura Muito Baixa

#### ❌ `app/core/auth.py` - 0% (32 statements missing)
**Faltam testes para:**
- `verify_password` - verificar senha correta
- `verify_password` - verificar senha incorreta
- `get_password_hash` - gerar hash de senha
- `create_access_token` - criar token de acesso
- `create_refresh_token` - criar token de refresh
- `decode_token` - decodificar token válido
- `decode_token` - erro com token inválido
- `decode_token` - erro com token expirado

#### ❌ `app/api/dependencies.py` - 0% (19 statements missing)
**Faltam testes para:**
- `get_current_user` - obter usuário autenticado
- `get_current_user` - erro quando não autenticado
- `require_role` - verificar role permitido
- `require_role` - erro quando role não permitido
- `OptionalUser` - retornar usuário quando autenticado
- `OptionalUser` - retornar None quando não autenticado

---

## 📋 Plano de Ação para 100% de Cobertura

### Prioridade Alta (Funcionalidades Críticas)

1. **AuthService e Auth API** (16 + 11 = 27 statements)
   - Autenticação e autorização são críticas
   - Impacto: Alto
   - Estimativa: 2-3 horas

2. **OrderService e Orders API** (0% cobertura)
   - Fluxo de compra é crítico
   - Impacto: Alto
   - Estimativa: 3-4 horas

3. **PhotoService e Photos API** (0% cobertura)
   - Upload e gerenciamento de fotos é crítico
   - Impacto: Alto
   - Estimativa: 3-4 horas

### Prioridade Média

4. **PhotoRepository** (0% cobertura)
   - Base para PhotoService
   - Impacto: Médio
   - Estimativa: 1 hora

5. **Schemas (Photo e Order)** (0% cobertura)
   - Validação de dados
   - Impacto: Médio
   - Estimativa: 1 hora

6. **Core Auth e Dependencies** (32 + 19 = 51 statements)
   - Infraestrutura de autenticação
   - Impacto: Médio
   - Estimativa: 2-3 horas

### Prioridade Baixa (Pode ser mockado)

7. **EmailService** (0% cobertura)
   - Pode ser testado com mocks
   - Impacto: Baixo
   - Estimativa: 1-2 horas

8. **StorageService** (0% cobertura)
   - Pode ser testado com mocks (boto3)
   - Impacto: Baixo
   - Estimativa: 2 horas

9. **WatermarkService** (0% cobertura)
   - Processamento de imagem
   - Impacto: Baixo
   - Estimativa: 1-2 horas

---

## 🎯 Estimativa Total

**Tempo estimado para 100% de cobertura:** 16-22 horas

**Testes adicionais necessários:** ~80-100 testes

---

## 📝 Recomendações

1. **Usar mocks para serviços externos:**
   - `boto3` (S3) - usar `moto` ou `unittest.mock`
   - `sendgrid` - usar `unittest.mock`
   - `PIL` (Pillow) - pode ser testado com imagens reais pequenas

2. **Criar fixtures adicionais:**
   - `sample_order` - pedido de exemplo
   - `sample_order_item` - item de pedido de exemplo
   - `mock_storage_service` - mock do StorageService
   - `mock_email_service` - mock do EmailService

3. **Testes de integração:**
   - Considerar testes de integração para fluxos completos (ex: criar pedido → enviar email)
   - Separar testes unitários de testes de integração

4. **Cobertura de branches:**
   - Atualmente apenas statements são cobertos
   - Adicionar testes para diferentes branches (if/else, try/except)

---

## 📊 Métricas Atuais vs. Meta

| Métrica | Atual | Meta | Gap |
|---------|-------|------|-----|
| Testes | 46 | ~130 | 84 |
| Cobertura de Statements | ~40% | 100% | 60% |
| Cobertura de Branches | ~20% | 100% | 80% |
| Módulos Testados | 4/12 | 12/12 | 8 |

---

## 🔍 Arquivos que Precisam de Testes

### Novos Arquivos de Teste Necessários:
- `tests/test_photo_repository.py`
- `tests/test_auth_service.py`
- `tests/test_photo_service.py`
- `tests/test_order_service.py`
- `tests/test_email_service.py`
- `tests/test_storage_service.py`
- `tests/test_watermark_service.py`
- `tests/test_auth_api.py`
- `tests/test_photos_api.py`
- `tests/test_orders_api.py`
- `tests/test_photo_schemas.py`
- `tests/test_order_schemas.py`
- `tests/test_core_auth.py`
- `tests/test_dependencies.py`

### Arquivos de Teste a Expandir:
- `tests/test_api.py` - adicionar testes para POST e PUT de eventos
- `tests/test_services.py` - adicionar testes para EventService (já completo)

---

**Última atualização:** Baseado na análise do código em `apps/backend/`
