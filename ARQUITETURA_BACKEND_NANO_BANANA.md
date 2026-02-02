# 🏗️ Arquitetura Backend - Nano Banana

## 📂 Estrutura de Arquivos

```
apps/backend/app/
├── api/
│   ├── nano_banana.py              ← Endpoints HTTP (API REST)
│   └── google_oauth.py             ← Endpoints OAuth Google
│
├── services/
│   ├── nano_banana_service.py      ← Lógica principal
│   ├── quality_filter_service.py   ← Validação de foto
│   └── google_oauth_service.py     ← OAuth Google
│
├── models/
│   └── nano_banana.py              ← Tabelas do banco (ORM)
│
├── schemas/
│   └── nano_banana.py              ← Validação de dados
│
└── core/
    └── google_gemini.py            ← Cliente Google Gemini API
```

---

## 🔗 Como Funciona - Fluxo

```
CLIENTE FRONTEND
    ↓
POST /api/nano-banana/photos/{id}/process
    ↓
[nano_banana.py - ENDPOINT]
    ├─ Valida autenticação
    ├─ Valida role = PHOTOGRAPHER
    └─ Chama NanoBananaService
        ↓
[nano_banana_service.py - ORQUESTRAÇÃO]
    ├─ Verifica se foto existe
    ├─ Chama QualityFilterService
    │   ├─ Verifica desfoque
    │   ├─ Verifica duplicatas
    │   └─ Retorna se pode processar
    │
    ├─ Verifica saldo de tokens
    ├─ Deduz 100 tokens do usuário
    │
    ├─ Chama GoogleGeminiClient
    │   ├─ Download foto do S3 (TODO)
    │   ├─ Codifica em Base64
    │   ├─ Envia para Google Gemini API
    │   └─ Recebe resultado processado
    │
    ├─ Upload foto processada para S3 (TODO)
    ├─ Atualiza transação como "completed"
    │
    └─ Retorna resultado para frontend
        ↓
RESPOSTA JSON com foto processada
```

---

## 📝 Arquivos Detalhados

### **1. API Endpoints** (`nano_banana.py`)

```python
# GET /api/nano-banana/tokens
# Retorna: {"balance": 50, "plan": "free", "total_used": 0}

# GET /api/nano-banana/photos/{photo_id}/quality-check
# Retorna: {"passed": true, "can_process": true, "issues": []}

# POST /api/nano-banana/photos/{photo_id}/process
# Body: {"prompt": "...", "style": "professional"}
# Retorna: {"success": true, "processed_photo_url": "...", "tokens_used": 100}

# GET /api/nano-banana/transactions
# Retorna: [{"id": "...", "tokens_used": 100, "status": "completed"}]

# POST /api/nano-banana/upgrade-plan
# Body: {"plan": "pro"}
# Retorna: {"success": true, "new_balance": 2000}
```

**Responsabilidade:** 
- Receber requisições HTTP
- Validar autenticação e permissões
- Orquestrar chamadas aos serviços
- Retornar JSON

---

### **2. Serviço Principal** (`nano_banana_service.py`)

```python
class NanoBananaService:
    
    # TOKEN MANAGEMENT
    def get_or_create_token_balance(user_id)
    def get_balance(user_id)
    def has_sufficient_tokens(user_id, tokens_needed)
    def deduct_tokens(user_id, amount, photo_id, prompt)
    def refund_tokens(user_id, amount, transaction_id)
    
    # QUALITY CHECK
    def check_photo_quality(user_id, photo_id)
    
    # PROCESSING
    def process_photo(user_id, photo_id, prompt, style, advanced_options)
    def _call_gemini_api(photo_data, prompt, style, options)
    
    # TRANSACTIONS
    def get_transactions(user_id, skip, limit)
    
    # PLAN MANAGEMENT
    def upgrade_plan(user_id, new_plan)
```

**Responsabilidade:**
- Orquestrar todo o fluxo
- Gerenciar tokens (deduzir, reembolsar)
- Chamar outros serviços
- Atualizar banco de dados
- Tratar erros e reembolsos

---

### **3. Validação de Qualidade** (`quality_filter_service.py`)

```python
class QualityFilterService:
    
    @staticmethod
    def check_blur(image_path)          # Laplacian variance
    @staticmethod
    def check_resolution(image_path)    # Min 640x480
    @staticmethod
    def check_file_size(file_size)      # Max 20MB
    @staticmethod
    def check_format(image_path)        # JPEG/PNG/WebP
    @staticmethod
    def calculate_phash(image_path)     # Perceptual hash
    @staticmethod
    def check_duplicates(phash)         # Hamming distance
    @staticmethod
    def build_quality_report(photo_path)
```

**Responsabilidade:**
- Análise técnica da imagem (OpenCV)
- Detecção de desfoque
- Detecção de duplicatas
- Validação de especificações

---

### **4. Cliente Google Gemini** (`google_gemini.py`)

```python
class GoogleGeminiClient:
    
    def process_image(
        image_data,      # bytes da imagem
        prompt,          # "Melhorar iluminação"
        style,           # "professional"
        advanced_options # {"brightness": 10}
    ) -> dict
    
    def estimate_tokens(prompt, image_data)
    def check_api_key()
    
    @staticmethod
    def _encode_image_to_base64(image_data)
    @staticmethod
    def _get_image_media_type(image_data)
```

**Responsabilidade:**
- Comunicar com Google Gemini API
- Codificar imagens em Base64
- Fazer requisições HTTP
- Extrair resultados
- Tratar erros de segurança (NSFW, etc)

---

### **5. Models - Banco de Dados** (`nano_banana.py`)

```python
# Tabela: nano_banana_tokens
class NanoBananaTokens:
    id: UUID
    user_id: UUID (FK → users.id) ⭐ ÚNICO por usuário
    balance: int              # Saldo atual
    plan: str                 # free|basic|pro|enterprise
    total_used: int          # Total histórico
    created_at: datetime
    updated_at: datetime
    last_reset: datetime     # Próximo reset mensal

# Tabela: nano_banana_transactions
class NanoBananaTransaction:
    id: UUID
    user_id: UUID (FK → users.id)
    photo_id: UUID (FK → photos.id)
    tokens_used: int
    prompt: str
    status: str              # pending|completed|failed
    result_photo_id: UUID    # FK → photos.id
    error_message: str
    created_at: datetime
    completed_at: datetime
```

**Responsabilidade:**
- Definir estrutura do banco
- SQLAlchemy ORM mapping

---

### **6. Schemas - Validação** (`nano_banana.py`)

```python
class NanoBananaRequest:
    prompt: str
    style: Optional[str]
    advanced_options: Optional[dict]

class QualityCheckResult:
    photo_id: UUID
    passed: bool
    issues: list
    can_process: bool
    recommendation: Optional[str]

class TokenBalance:
    balance: int
    plan: str
    total_used: int
    monthly_reset_date: Optional[datetime]

class ProcessingResult:
    success: bool
    photo_id: UUID
    processed_photo_url: str
    tokens_used: int
    tokens_remaining: int
    processing_time_ms: int

class UpgradePlanRequest:
    plan: str

class UpgradePlanResponse:
    success: bool
    new_plan: str
    new_balance: int
    monthly_limit: int
```

**Responsabilidade:**
- Validar dados de entrada (Pydantic)
- Documentar tipos esperados
- Linter automático

---

### **7. Google OAuth** (`google_oauth_service.py` e `google_oauth.py`)

```python
class GoogleOAuthService:
    
    def get_authorization_url(redirect_uri)
    def exchange_code_for_token(code, redirect_uri)
    def refresh_access_token(refresh_token)
    def get_user_info(access_token)
    def validate_token(access_token)
    def revoke_token(access_token)
```

**Endpoints:**
- `GET /api/auth/google/authorization-url`
- `POST /api/auth/google/callback`
- `GET /api/auth/google/disconnect`
- `POST /api/auth/google/refresh-token`

**Responsabilidade:**
- OAuth 2.0 flow com Google
- Troca de authorization code por token
- Validação de tokens
- Logout

---

## 💾 Banco de Dados

### **Tabelas Novas**
```sql
nano_banana_tokens
├─ id: UUID (PK)
├─ user_id: UUID (FK, UNIQUE) → users.id
├─ balance: INTEGER
├─ plan: VARCHAR(50)
├─ total_used: INTEGER
└─ timestamps

nano_banana_transactions
├─ id: UUID (PK)
├─ user_id: UUID (FK) → users.id
├─ photo_id: UUID (FK) → photos.id
├─ tokens_used: INTEGER
├─ prompt: TEXT
├─ status: VARCHAR(50)
├─ result_photo_id: UUID (FK) → photos.id
└─ timestamps
```

### **Tabelas Modificadas**
- `users` - Adicionado: `nano_banana_tokens` (relationship)

### **Migration**
```
f31ede82c55b_add_nano_banana_tables_tokens_and_transactions
```

---

## 🔑 Constantes & Configurações

```python
# TOKEN_COSTS
TOKEN_COSTS = {
    "nano_banana_basic": 50,
    "nano_banana_pro": 100,      # ⭐ Custo padrão
    "batch_processing": 250,
}

# PLAN_LIMITS (tokens/mês)
PLAN_LIMITS = {
    "free": 50,                 # Grátis (trial)
    "basic": 500,               # R$ 9,90
    "pro": 2000,                # R$ 29,90
    "enterprise": 10000,        # R$ 99,90
}
```

---

## 🔐 Autenticação & Permissões

```python
# Todos os endpoints requerem autenticação

# GET /api/nano-banana/tokens
# ✅ Autenticado = Pode ver seu saldo

# POST /api/nano-banana/photos/{id}/process
# ✅ Autenticado
# ✅ Role = PHOTOGRAPHER
# ✅ Tokens >= 100
# ✅ Foto existe

# POST /api/nano-banana/upgrade-plan
# ✅ Autenticado
# ✅ Pagamento bem-sucedido
```

---

## 📦 Dependências Adicionadas

```python
# requirements.txt
opencv-python==4.13.0.90        # Análise de imagem (qualidade)
httpx==0.26.0                   # Cliente HTTP async
Pillow>=10.0.0                  # Processamento de imagem
```

---

## ⚙️ Como Usar a API

### **1. Cliente consegue tokens**
```bash
POST /api/nano-banana/upgrade-plan
{
  "plan": "pro"
}
```

### **2. Cliente verifica qualidade**
```bash
GET /api/nano-banana/photos/{photo_id}/quality-check
```

### **3. Cliente processa foto**
```bash
POST /api/nano-banana/photos/{photo_id}/process
{
  "prompt": "Melhorar iluminação",
  "style": "professional"
}
```

### **4. Cliente vê histórico**
```bash
GET /api/nano-banana/transactions?skip=0&limit=10
```

---

## 🚨 TODO - Não Implementado

```python
❌ nano_banana_service.py:175
   # TODO: Implementar download de S3
   # Precisa: boto3, S3_ENDPOINT_URL, S3_ACCESS_KEY
   
❌ nano_banana_service.py:220
   # TODO: Validar propriedade da foto
   # Verificar: photo.album_id == user.album_ids
   
❌ nano_banana_service.py:256
   # TODO: Download do S3
   # Buscar arquivo original
   
❌ nano_banana_service.py:276
   # TODO: Upload para S3
   # Salvar foto processada
   
❌ nano_banana_service.py:385
   # TODO: Integração com Mercado Pago
   # Cobrar pelo upgrade de plano
```

---

## 📊 Fluxo Completo de Exemplo

```
1. Fotógrafo faz POST /api/nano-banana/upgrade-plan?plan=pro
   ↓
   Backend: Cria NanoBananaTokens com 2000 tokens

2. Fotógrafo GET /api/nano-banana/tokens
   ↓
   Backend: Retorna {"balance": 2000, "plan": "pro"}

3. Fotógrafo GET /api/nano-banana/photos/{id}/quality-check
   ↓
   Backend: Analisa imagem com OpenCV
   ↓
   Retorna: {"passed": true, "can_process": true}

4. Fotógrafo POST /api/nano-banana/photos/{id}/process
   {
     "prompt": "Melhorar cores",
     "style": "professional"
   }
   ↓
   Backend:
   ├─ Deduz 100 tokens (2000 → 1900)
   ├─ Chama Google Gemini API
   ├─ Recebe descrição/análise
   ├─ Cria transação com status=completed
   └─ Retorna resultado
   
   Response:
   {
     "success": true,
     "processed_photo_url": "https://s3.../processed.jpg",
     "tokens_used": 100,
     "tokens_remaining": 1900
   }

5. Fotógrafo GET /api/nano-banana/transactions
   ↓
   Backend: Retorna [
     {"id": "...", "tokens_used": 100, "status": "completed", "created_at": "..."}
   ]
```

---

## 🎯 Resumo

| Camada | Arquivo | Responsabilidade |
|--------|---------|------------------|
| **HTTP** | `api/nano_banana.py` | Receber requisições |
| **Negócio** | `services/nano_banana_service.py` | Orquestração |
| **Validação** | `services/quality_filter_service.py` | Análise técnica |
| **IA** | `core/google_gemini.py` | Processamento com IA |
| **BD** | `models/nano_banana.py` | Persistência |
| **Tipagem** | `schemas/nano_banana.py` | Validação dados |
| **OAuth** | `services/google_oauth_service.py` | Autenticação Google |

**Status:** ✅ Estrutura completa
**Faltam:** ❌ S3 download/upload, ❌ Pagamento
