# Integração Nano Banana - Documentação Completa

## 📋 Visão Geral

Integração do Google Gemini Nano Banana Pro para edição e melhoria de fotos de eventos. Sistema de cobrança por tokens, com autenticação via conta Google do usuário.

**Modelo de Negócio:**
- Feature premium paga
- Usuário utiliza sua própria conta Google
- Tokens descontados da conta do próprio usuário
- Foto processada retorna ao sistema

---

## 🏗️ Arquitetura da Solução

```
┌─────────────────────────────────────────────────────────────┐
│                    Photo Events Frontend                      │
│  (Next.js - Seletor de foto + Interface de edição)          │
└────────────────────────┬────────────────────────────────────┘
                         │
                         ▼
┌─────────────────────────────────────────────────────────────┐
│              Backend - API Admin/Photos                       │
│  • Validação de permissões (PHOTOGRAPHER)                    │
│  • Pré-filtro de qualidade (desfoque, duplicatas)           │
│  • Gerenciamento de tokens do usuário                        │
└────────────┬────────────────────────────────────┬────────────┘
             │                                    │
             ▼                                    ▼
┌──────────────────────────┐        ┌──────────────────────────┐
│   Nano Banana Service    │        │   Google OAuth 2.0       │
│  (Image Processing)      │        │  (Autenticação)          │
└──────────────────────────┘        └──────────────────────────┘
             │
             ▼
┌──────────────────────────┐
│   Google Gemini API      │
│   (Nano Banana Pro)      │
└──────────────────────────┘
```

---

## 🔐 Autenticação e Autorização

### 1. Google OAuth 2.0 Setup

**Configuração no Google Cloud Console:**
```
1. Criar projeto no Google Cloud Console
2. Habilitar APIs:
   - Google Gemini API
   - Google Photos API (opcional, para integração futura)
3. Criar credenciais OAuth 2.0
4. Configurar URLs de redirect
```

**Variáveis de Ambiente (.env):**
```env
# Google OAuth
GOOGLE_OAUTH_CLIENT_ID=seu_client_id
GOOGLE_OAUTH_CLIENT_SECRET=seu_client_secret
GOOGLE_OAUTH_REDIRECT_URI=http://localhost:3000/auth/google/callback

# Nano Banana / Gemini
GOOGLE_GEMINI_API_KEY=sua_api_key
GEMINI_MODEL=gemini-2.0-flash  # ou gemini-pro-vision

# Config
NANO_BANANA_ENABLED=true
NANO_BANANA_MAX_TOKENS_FREE_TIER=50
```

### 2. Fluxo de Autenticação

**Passo 1: Usuário inicia processamento**
```
POST /api/photos/{photo_id}/process-nano-banana
Headers: Authorization: Bearer {token_jwt}
Body: {
  "prompt": "Melhorar iluminação e brilho da foto"
}
```

**Passo 2: Backend verifica**
- ✅ Token JWT válido
- ✅ Usuário é PHOTOGRAPHER
- ✅ Saldo de tokens disponível
- ✅ Foto existe e pertence ao usuário

**Passo 3: Backend obtém token Google**
- Valida/renova token OAuth do usuário
- Se expirado, retorna erro pedindo re-autenticação

**Passo 4: Processa com Nano Banana**
- Chama API Gemini com foto + prompt
- Deduz tokens da conta do usuário
- Retorna foto processada

---

## 🎯 Pré-Filtro de Qualidade

### Detecção de Problemas

#### 1. **Desfoque (Blur Detection)**

```python
Método: Laplacian Variance
- Calcular Laplacian da imagem
- Se variance < threshold: foto desfocada
- Threshold recomendado: 100-150

Implementação:
- OpenCV: cv2.Laplacian()
- Pillow: ImageFilter.FIND_EDGES
```

**Resultado:**
```json
{
  "photo_id": "uuid",
  "quality_check": {
    "is_blurry": true,
    "blur_score": 45.2,
    "recommendation": "Foto muito desfocada. Não recomendamos processar."
  }
}
```

#### 2. **Detecção de Duplicatas**

```python
Método: Perceptual Hash (pHash)
- Gerar hash perceptual de cada foto
- Comparar similarity com outras fotos do álbum
- Se similarity > 95%: considerar duplicata

Comparação: Hamming distance
```

**Resultado:**
```json
{
  "photo_id": "uuid",
  "quality_check": {
    "is_duplicate": true,
    "similar_to": "uuid-of-similar-photo",
    "similarity_score": 96.5
  }
}
```

#### 3. **Validações Adicionais**

```python
- Resolução mínima: 640x480
- Tamanho: máximo 20MB
- Formato: JPEG, PNG, WebP
- Conteúdo: validação contra NSFW (via API)
```

### Endpoint de Pré-Filtro

```
GET /api/photos/{photo_id}/quality-check
Response:
{
  "photo_id": "uuid",
  "passed": false,
  "issues": [
    {
      "type": "blur",
      "severity": "high",
      "score": 45.2,
      "message": "Foto desfocada demais"
    },
    {
      "type": "duplicate",
      "severity": "warning",
      "similar_to": "uuid",
      "score": 96.5
    }
  ],
  "can_process": false,
  "recommendation": "Não processar com Nano Banana"
}
```

---

## 💰 Sistema de Tokens

### Modelo de Cobrança

```
Nano Banana Pro (modelo Thinking):
- 1 processamento = 100 tokens (exemplo)
- Free tier: 50 tokens/mês (usuário novo)
- Plano pago: 500-5000 tokens/mês

Tabela de preços:
- Free: R$0 (50 tokens)
- Básico: R$9,90 (500 tokens)
- Pro: R$29,90 (2000 tokens)
- Enterprise: R$99,90 (10000 tokens)
```

### Schema no Banco de Dados

```sql
-- Tabela de saldo de tokens
CREATE TABLE user_nano_banana_tokens (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL UNIQUE,
  balance INTEGER NOT NULL DEFAULT 50,
  plan VARCHAR(50) DEFAULT 'free',
  total_used INTEGER DEFAULT 0,
  last_reset TIMESTAMP,
  created_at TIMESTAMP,
  updated_at TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES "user" (id)
);

-- Tabela de transações
CREATE TABLE nano_banana_transactions (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL,
  photo_id UUID NOT NULL,
  tokens_used INTEGER NOT NULL,
  prompt TEXT,
  status VARCHAR(50), -- pending, completed, failed
  result_photo_id UUID,
  error_message TEXT,
  created_at TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES "user" (id),
  FOREIGN KEY (photo_id) REFERENCES photo (id)
);
```

### Endpoints de Gerenciamento de Tokens

```
GET /api/nano-banana/tokens
Response: {
  "balance": 150,
  "plan": "pro",
  "total_used": 350,
  "reset_date": "2026-03-02"
}

GET /api/nano-banana/transactions?skip=0&limit=10
Response: [
  {
    "id": "uuid",
    "photo_id": "uuid",
    "tokens_used": 100,
    "status": "completed",
    "created_at": "2026-02-02T10:30:00Z"
  }
]

POST /api/nano-banana/upgrade-plan
Body: { "plan": "pro" }
Response: { "new_balance": 2000, "plan": "pro" }
```

---

## 📸 Fluxo de Processamento de Foto

### Passo 1: Validação Inicial

```
POST /api/photos/{photo_id}/process-nano-banana
{
  "prompt": "Melhorar cores e iluminação",
  "style": "professional",
  "advanced_options": {
    "brightness_adjustment": 0.1,
    "contrast_adjustment": 0.15,
    "apply_style_transfer": false
  }
}

Validações:
1. Foto existe?
2. Pertence ao usuário autenticado?
3. Usuário tem saldo de tokens?
4. Foto passou no pré-filtro?
```

### Passo 2: Pré-Filtro de Qualidade

```
1. Executar quality-check
2. Se falhar:
   - Retornar erro com motivo
   - Sugerir alternativas
3. Se passar: continuar
```

### Passo 3: Preparar Foto para Gemini

```
1. Fazer download da foto original do S3
2. Validar integridade
3. Converter para formato aceito (JPEG/PNG)
4. Redimensionar se necessário (max 2K)
5. Comprimir se > 20MB
```

### Passo 4: Chamar Nano Banana API

```python
# Pseudocódigo
response = gemini_client.process_image(
    image=photo_data,
    model="gemini-2.0-flash-thinking",
    prompt=user_prompt,
    temperature=0.7,
    max_tokens=1000
)

resultado = response.content
tokens_usados = response.usage.tokens
```

### Passo 5: Salvar Resultado

```
1. Upload foto processada para S3
   - Caminho: processed/{album_id}/{photo_id}_processed.jpg
2. Registrar transação
3. Deduzir tokens do usuário
4. Retornar URL da foto
```

### Passo 6: Resposta ao Frontend

```json
{
  "success": true,
  "photo_id": "uuid",
  "processed_photo_url": "https://cdn.../processed/uuid.jpg",
  "tokens_used": 100,
  "tokens_remaining": 50,
  "processing_time_ms": 2500
}
```

---

## 🔌 Implementação Backend

### Estrutura de Pastas

```
apps/backend/app/
├── services/
│   ├── nano_banana_service.py      # Orquestração
│   ├── quality_filter_service.py   # Pré-filtro
│   └── google_oauth_service.py     # Autenticação Google
├── api/
│   └── nano_banana.py              # Endpoints
├── schemas/
│   └── nano_banana.py              # Pydantic models
├── models/
│   ├── nano_banana_tokens.py       # ORM
│   └── nano_banana_transaction.py  # ORM
└── core/
    └── google_gemini.py            # Cliente Gemini
```

### Pydantic Schemas

```python
# schemas/nano_banana.py

class NanoBananaRequest(BaseModel):
    prompt: str = Field(..., min_length=10, max_length=500)
    style: Optional[str] = None
    advanced_options: Optional[dict] = None

class QualityCheckResult(BaseModel):
    photo_id: UUID
    passed: bool
    issues: List[dict]
    can_process: bool

class TokenBalance(BaseModel):
    balance: int
    plan: str
    total_used: int
    reset_date: datetime

class ProcessingResult(BaseModel):
    success: bool
    photo_id: UUID
    processed_photo_url: str
    tokens_used: int
    tokens_remaining: int
    processing_time_ms: int
```

---

## 🧪 Testes

### Testes Unitários

```python
# tests/test_quality_filter.py
- test_detect_blurry_image()
- test_detect_duplicate_image()
- test_validate_image_resolution()

# tests/test_nano_banana_service.py
- test_process_photo_success()
- test_insufficient_tokens()
- test_invalid_prompt()
```

### Testes de Integração

```python
# tests/integration/test_nano_banana_flow.py
- test_complete_processing_flow()
- test_quality_check_blocks_bad_photo()
- test_tokens_deducted_correctly()
```

---

## 📱 Frontend Integration (Next.js)

### Componentes Necessários

```
components/NanoBananaEditor.tsx
├── ImageSelector
├── QualityChecker
├── PromptInput
├── TokenDisplay
├── ProcessingSpinner
└── BeforeAfterViewer

pages/editor/nano-banana.tsx
└── Integração com layout admin
```

### Hook de Uso

```typescript
const useNanoBanana = () => {
  const [isProcessing, setIsProcessing] = useState(false)
  const [tokens, setTokens] = useState(null)
  
  const processPhoto = async (photoId, prompt) => {
    // 1. Check quality
    // 2. Get token balance
    // 3. Call API
    // 4. Update balance
    // 5. Return result
  }
  
  return { processPhoto, isProcessing, tokens }
}
```

---

## 🚀 Roadmap de Implementação

### **Fase 1: Preparação (Sprint 1)**
- [ ] Criar documentação técnica (DONE)
- [ ] Setup Google Cloud Console
- [ ] Criar schemas no banco de dados
- [ ] Configurar variáveis de ambiente

### **Fase 2: Serviços Core (Sprint 2)**
- [ ] Implementar quality filter service
- [ ] Implementar Nano Banana service
- [ ] Implementar token management
- [ ] Criar testes unitários

### **Fase 3: API & Endpoints (Sprint 3)**
- [ ] Criar endpoints de processamento
- [ ] Implementar autenticação Google
- [ ] Criar endpoints de tokens
- [ ] Documentar no Swagger

### **Fase 4: Frontend (Sprint 4)**
- [ ] Criar componentes React
- [ ] Integrar com API
- [ ] Criar fluxo de pagamento
- [ ] Testes E2E

### **Fase 5: QA & Deploy (Sprint 5)**
- [ ] Testes completos
- [ ] Documentação de usuário
- [ ] Deploy em staging
- [ ] Deploy em produção

---

## ⚠️ Considerações de Segurança

1. **API Keys:**
   - Nunca expor `GOOGLE_GEMINI_API_KEY` no frontend
   - Usar backend como proxy

2. **Autenticação:**
   - Validar token Google em cada requisição
   - Implementar refresh token flow

3. **Rate Limiting:**
   - Max 10 processamentos/minuto por usuário
   - Max 100 processamentos/dia por usuário

4. **Validação de Conteúdo:**
   - Verificar conteúdo NSFW antes de processar
   - Rejeitar imagens violentas ou inadequadas

5. **Auditoria:**
   - Registrar todas as transações
   - Manter histórico de processamentos

---

## 📚 Referências

- [Google Gemini API Docs](https://ai.google.dev/docs)
- [Nano Banana Documentation](https://gemini.google/br/overview/image-generation/)
- [OpenCV Blur Detection](https://docs.opencv.org/master/)
- [Perceptual Hashing](https://www.hackerfactor.com/blog/index.php?/archives/432-Looks-Like-It.html)

---

## 📞 Suporte e Troubleshooting

### Erros Comuns

**"Insufficient tokens"**
- Solução: Usuário precisa fazer upgrade do plano

**"Photo is too blurry"**
- Solução: Sugerir usar foto de melhor qualidade

**"Google OAuth token expired"**
- Solução: Pedir ao usuário re-autenticar

---

**Status:** 🟢 Pronto para implementação
**Última atualização:** 2026-02-02
**Autor:** Dev Team
