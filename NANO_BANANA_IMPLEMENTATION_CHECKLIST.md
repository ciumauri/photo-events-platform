# Checklist de Implementação - Nano Banana

## ✅ Concluído

- [x] **Documentação Completa** (NANO_BANANA_INTEGRATION.md)
  - Arquitetura e fluxo
  - Autenticação Google OAuth
  - Pré-filtro de qualidade
  - Sistema de tokens
  - Roadmap de implementação

- [x] **Schemas Pydantic** (app/schemas/nano_banana.py)
  - NanoBananaRequest
  - QualityCheckResult
  - TokenBalance
  - ProcessingResult
  - NanoBananaTransaction
  - UpgradePlanRequest/Response

- [x] **Modelos ORM** (app/models/nano_banana.py)
  - NanoBananaTokens (tabela de saldo)
  - NanoBananaTransaction (tabela de transações)

- [x] **Serviço de Pré-Filtro** (app/services/quality_filter_service.py)
  - ✅ Detecção de desfoque (Laplacian variance)
  - ✅ Detecção de duplicatas (Perceptual hash)
  - ✅ Validação de resolução
  - ✅ Validação de tamanho
  - ✅ Validação de formato
  - ✅ Relatório completo de qualidade

- [x] **Serviço Principal** (app/services/nano_banana_service.py)
  - ✅ Gerenciamento de tokens
  - ✅ Verificação de qualidade
  - ✅ Orquestração de processamento
  - ✅ Histórico de transações
  - ✅ Upgrade de plano

- [x] **Endpoints da API** (app/api/nano_banana.py)
  - ✅ GET /tokens
  - ✅ GET /photos/{id}/quality-check
  - ✅ POST /photos/{id}/process
  - ✅ GET /transactions
  - ✅ POST /upgrade-plan

---

## 🔄 Próximos Passos (Ordem de Prioridade)

### Fase 1: Integração do Banco de Dados (1-2 dias)

- [ ] **1.1 - Criar Migrations do Alembic**
  ```bash
  cd apps/backend
  alembic revision --autogenerate -m "Add nano_banana tables"
  alembic upgrade head
  ```
  - [ ] Gerar migration automática
  - [ ] Testar migration em dev
  - [ ] Testar rollback

- [ ] **1.2 - Atualizar Relacionamentos**
  - [ ] Adicionar relacionamento em `app/models/user.py`:
    ```python
    nano_banana_tokens = relationship("NanoBananaTokens", back_populates="user")
    ```
  - [ ] Atualizar imports em `app/models/__init__.py`

- [ ] **1.3 - Registrar Novo Router**
  - [ ] Adicionar em `app/main.py`:
    ```python
    from app.api import nano_banana
    app.include_router(nano_banana.router)
    ```

---

### Fase 2: Integração Google Gemini (2-3 dias)

- [ ] **2.1 - Setup Google Cloud Console**
  - [ ] Criar projeto no Google Cloud
  - [ ] Habilitar Google Gemini API
  - [ ] Criar API Key
  - [ ] Adicionar a variável `.env`:
    ```env
    GOOGLE_GEMINI_API_KEY=sua_chave_aqui
    ```

- [ ] **2.2 - Criar Cliente Gemini**
  - [ ] Criar `app/core/google_gemini.py`:
    ```python
    class GoogleGeminiClient:
        def process_image(self, image_data, prompt, style=None):
            # Implementar chamada à API
            pass
    ```
  - [ ] Testar com imagem de exemplo
  - [ ] Implementar tratamento de erros

- [ ] **2.3 - Integrar com NanoBananaService**
  - [ ] Adicionar método `_call_gemini_api()` em `nano_banana_service.py`
  - [ ] Completar implementação de `process_photo()`
  - [ ] Testar fluxo completo

---

### Fase 3: Google OAuth 2.0 (2-3 dias)

- [ ] **3.1 - Setup Google OAuth**
  - [ ] Criar credenciais em Google Cloud Console
  - [ ] Configurar Redirect URIs:
    ```
    http://localhost:3000/auth/google/callback
    https://api.registraae.com/auth/google/callback
    ```
  - [ ] Adicionar ao `.env`:
    ```env
    GOOGLE_OAUTH_CLIENT_ID=seu_client_id
    GOOGLE_OAUTH_CLIENT_SECRET=seu_client_secret
    GOOGLE_OAUTH_REDIRECT_URI=http://localhost:3000/auth/google/callback
    ```

- [ ] **3.2 - Criar Serviço Google OAuth**
  - [ ] Criar `app/services/google_oauth_service.py`
  - [ ] Implementar:
    - Obtenção de authorization code
    - Troca de código por access token
    - Validação de token
    - Refresh de token expirado

- [ ] **3.3 - Armazenar Tokens Google**
  - [ ] Adicionar campo em `User` model:
    ```python
    google_oauth_token = Column(String, nullable=True)  # Encrypted
    google_oauth_token_expires_at = Column(DateTime, nullable=True)
    ```
  - [ ] Criar migration
  - [ ] Implementar criptografia de token

---

### Fase 4: Testes (2 dias)

- [ ] **4.1 - Testes Unitários**
  - [ ] `tests/test_quality_filter_service.py`
    - [ ] test_detect_blurry_image()
    - [ ] test_detect_duplicate_image()
    - [ ] test_validate_resolution()
    - [ ] test_calculate_phash()

  - [ ] `tests/test_nano_banana_service.py`
    - [ ] test_get_balance()
    - [ ] test_deduct_tokens()
    - [ ] test_insufficient_tokens_error()
    - [ ] test_upgrade_plan()

- [ ] **4.2 - Testes de Integração**
  - [ ] `tests/integration/test_nano_banana_endpoints.py`
    - [ ] test_quality_check_endpoint()
    - [ ] test_process_photo_success()
    - [ ] test_process_photo_insufficient_tokens()
    - [ ] test_list_transactions()

---

### Fase 5: Frontend (3-4 dias)

- [ ] **5.1 - Componentes React**
  - [ ] Criar `components/NanoBanana/TokenDisplay.tsx`
  - [ ] Criar `components/NanoBanana/QualityChecker.tsx`
  - [ ] Criar `components/NanoBanana/PromptInput.tsx`
  - [ ] Criar `components/NanoBanana/ProcessingSpinner.tsx`
  - [ ] Criar `components/NanoBanana/BeforeAfterViewer.tsx`

- [ ] **5.2 - Página de Editor**
  - [ ] Criar `pages/editor/nano-banana.tsx`
  - [ ] Integrar componentes
  - [ ] Implementar seletor de foto

- [ ] **5.3 - Hooks Customizados**
  - [ ] Criar `lib/hooks/useNanoBanana.ts`
  - [ ] Criar `lib/api/nano-banana.ts` (client)
  - [ ] Testar fluxo completo

- [ ] **5.4 - Sistema de Pagamento**
  - [ ] Integrar com Stripe/Mercado Pago
  - [ ] Criar página de upgrade
  - [ ] Implementar webhook de pagamento

---

### Fase 6: Deploy e Documentação (1-2 dias)

- [ ] **6.1 - Documentação**
  - [ ] Atualizar README.md
  - [ ] Adicionar seção de Nano Banana
  - [ ] Exemplos de uso
  - [ ] Guia de troubleshooting

- [ ] **6.2 - Configuração de Produção**
  - [ ] Adicionar variáveis de ambiente em produção
  - [ ] Testar em staging
  - [ ] Setup de monitoring

- [ ] **6.3 - Deploy**
  - [ ] Build das imagens Docker
  - [ ] Deploy em staging
  - [ ] Testes E2E em staging
  - [ ] Deploy em produção

---

## 📋 Dependências e Requisitos

### Bibliotecas Python Necessárias

```bash
# Já incluídas (verificar requirements.txt):
pip install opencv-python  # Para blur detection
pip install pillow         # Para image processing
pip install google-generativeai  # Para Gemini API
```

Se não estiverem, adicione ao `apps/backend/requirements.txt`:
```
opencv-python==4.8.1.78
Pillow==10.1.0
google-generativeai==0.3.0
cryptography==41.0.7  # Para criptografar tokens Google
```

### Variáveis de Ambiente

```env
# .env file
GOOGLE_GEMINI_API_KEY=sua_chave_aqui
GOOGLE_OAUTH_CLIENT_ID=seu_client_id
GOOGLE_OAUTH_CLIENT_SECRET=seu_client_secret
GOOGLE_OAUTH_REDIRECT_URI=http://localhost:3000/auth/google/callback
NANO_BANANA_ENABLED=true
```

---

## 🧪 Testes Manuais - Checklist

Antes de fazer deploy:

- [ ] Testar pré-filtro com foto desfocada
- [ ] Testar pré-filtro com foto duplicada
- [ ] Testar processamento com saldo suficiente
- [ ] Testar processamento com saldo insuficiente (erro 402)
- [ ] Testar upgrade de plano
- [ ] Testar histórico de transações
- [ ] Testar qualidade-check endpoint
- [ ] Testar chamada à API Gemini
- [ ] Testar re-autenticação Google com token expirado
- [ ] Testar webhook de pagamento

---

## 📊 Métricas de Sucesso

- ✅ Todos os endpoints respondendo com status 200
- ✅ Pré-filtro detectando corretamente desfoque (recall > 95%)
- ✅ Pré-filtro detectando duplicatas (accuracy > 90%)
- ✅ Processamento completo < 5 segundos
- ✅ Taxa de erro < 1%
- ✅ Tokens deduzidos corretamente
- ✅ Histórico de transações registrado

---

## 🔗 Links Úteis

- [Google Gemini API Docs](https://ai.google.dev/docs)
- [Nano Banana Overview](https://gemini.google/br/overview/image-generation/)
- [OpenCV Docs](https://docs.opencv.org/)
- [Perceptual Hashing](https://www.hackerfactor.com/blog/index.php?/archives/432-Looks-Like-It.html)
- [Google OAuth 2.0](https://developers.google.com/identity/protocols/oauth2)

---

## 💬 Notas

- Lembrar de adicionar rate limiting (10 req/min por usuário)
- Implementar refresh de tokens Google automaticamente
- Criar logs detalhados de todas as transações
- Considerar usar cache para pHash de fotos (Redis)
- Testar em diferentes dispositivos e navegadores

---

**Status:** 🟡 Em Progresso
**Próxima Revisão:** Após conclusão da Fase 1
**Última Atualização:** 2026-02-02
