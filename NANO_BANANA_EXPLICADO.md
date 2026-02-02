# 🎯 Nano Banana - Serviço Separado e Pago

## ✅ Está Implementado Corretamente

Nano Banana é um **serviço ADICIONAL** ao sistema de álbuns, **totalmente independente e pago**.

---

## 📐 ARQUITETURA

```
┌─────────────────────────────────────────────────────────────────┐
│                    SISTEMA DE FOTOS (GRATUITO)                  │
│                                                                 │
│  1. Usuário cria álbum                                          │
│  2. Usuário faz upload de fotos (já editadas manualmente)       │
│  3. Fotos ficam no álbum                                        │
│  4. Clientes compram/baixam fotos                              │
│                                                                 │
│  Endpoints:                                                     │
│  ├─ POST   /api/albums                  (Criar álbum)          │
│  ├─ POST   /api/photos                  (Upload foto)          │
│  ├─ GET    /api/albums/{id}/photos      (Listar fotos)         │
│  └─ POST   /api/orders                  (Vender foto)          │
└─────────────────────────────────────────────────────────────────┘
                              ⬆️
                    (NÃO INTERFERE)
                              ⬇️
┌─────────────────────────────────────────────────────────────────┐
│              NANO BANANA - PROCESSAMENTO COM IA (PAGO)           │
│                                                                 │
│  1. Usuário seleciona uma foto já postada                       │
│  2. Clica em "Processar com IA"                                 │
│  3. Escolhe o que quer fazer (melhorar, estilo, etc)           │
│  4. Sistema deduz 100 tokens da conta                           │
│  5. Google Gemini processa a foto                               │
│  6. Foto processada fica disponível                             │
│                                                                 │
│  Endpoints (SEPARADOS):                                        │
│  ├─ GET   /api/nano-banana/tokens      (Ver saldo)             │
│  ├─ GET   /api/nano-banana/photos/{id}/quality-check           │
│  ├─ POST  /api/nano-banana/photos/{id}/process (PROCESSAR)    │
│  ├─ GET   /api/nano-banana/transactions (Histórico)            │
│  └─ POST  /api/nano-banana/upgrade-plan (Comprar tokens)       │
└─────────────────────────────────────────────────────────────────┘
```

---

## 💰 MODELO DE NEGÓCIO

### **Sistema de Álbuns (GRATUITO)**
```
Usuário:
  ✓ Criar álbum ilimitado
  ✓ Upload de fotos ilimitado
  ✓ Edição manual (no seu PC/app)
  ✓ Vender fotos (com comissão sua)
  ✗ Custos: ZERO
```

### **Nano Banana (PAGO - Sistema de Tokens)**
```
Tokens = Créditos para processar fotos com IA

Planos:
┌──────────┬────────────┬─────────────────────┐
│ Plano    │ Tokens/mês │ Preço               │
├──────────┼────────────┼─────────────────────┤
│ Free     │ 50         │ Grátis (Trial)      │
│ Basic    │ 500        │ R$ 9,90/mês         │
│ Pro      │ 2000       │ R$ 29,90/mês        │
│ Enterprise│ 10000      │ R$ 99,90/mês        │
└──────────┴────────────┴─────────────────────┘

Custo por uso:
  • 1 processamento = 100 tokens

Exemplo:
  Plano Basic (500 tokens) = 5 processamentos/mês
```

---

## 🔄 FLUXO DE USO

### **Cenário 1: Criar e Postar Fotos (GRATUITO)**
```
1. Login no site
2. Criar novo álbum
   POST /api/albums
   {
     "name": "Casamento João e Maria",
     "date": "2026-02-14",
     "location": "Church Santa Maria"
   }

3. Upload de fotos (já editadas manualmente)
   POST /api/photos
   {
     "album_id": "uuid",
     "file": <imagem.jpg>,
     "title": "Noiva na porta da Igreja"
   }

4. Foto fica no álbum pronta para vender
   ✅ SEM CUSTO ADICIONAL
```

### **Cenário 2: Processar Foto com Nano Banana (PAGO)**
```
1. Usuário tem uma foto no álbum
2. Clica em "Melhorar com IA"

3. Sistema verifica:
   ✓ Foto existe?
   ✓ Qualidade OK? (não desfocada, não duplicada)
   ✓ Tem tokens suficientes? (precisa de 100)

4. Se tudo OK:
   POST /api/nano-banana/photos/{photo_id}/process
   {
     "prompt": "Melhorar iluminação e cores",
     "style": "professional"
   }

5. Backend deduz 100 tokens
6. Google Gemini processa
7. Foto processada salva
8. Retorna URL da foto processada

💰 CUSTO: 100 tokens do usuário
```

---

## 🗂️ ESTRUTURA DE ARQUIVOS

### **Serviço de Álbuns (GRATUITO)**
```
apps/backend/app/
├─ api/
│  └─ albums.py              ← Endpoints: criar álbum, listar
├─ services/
│  └─ album_service.py       ← Lógica de álbuns
├─ models/
│  └─ album.py               ← BD: tabela albums
└─ schemas/
   └─ album.py               ← Validação: criar álbum
```

### **Serviço Nano Banana (PAGO)**
```
apps/backend/app/
├─ api/
│  └─ nano_banana.py         ← Endpoints: processar, tokens, etc
├─ services/
│  ├─ nano_banana_service.py ← Orquestração
│  ├─ quality_filter_service.py ← Validação de qualidade
│  └─ google_oauth_service.py ← Autenticação Google
├─ models/
│  └─ nano_banana.py         ← BD: tokens + transações
├─ schemas/
│  └─ nano_banana.py         ← Validação: processar foto
└─ core/
   └─ google_gemini.py       ← Cliente Google Gemini API
```

**Separação completa! Não interferem um no outro.**

---

## 🎮 COMO USAR - FRONTEND

### **Exemplo 1: Postar Foto (GRATUITO)**
```typescript
import { adminCreateAlbum, adminUploadPhoto } from '@/lib/api/albums'

// 1. Criar álbum
const album = await adminCreateAlbum({
  name: "Casamento",
  date: "2026-02-14"
})

// 2. Upload de foto (já editada manualmente pelo usuário)
const photo = await adminUploadPhoto({
  album_id: album.id,
  file: userSelectedFile,
  title: "Noiva"
})

console.log("Foto postada!")
```

### **Exemplo 2: Processar com IA (PAGO)**
```typescript
import { 
  adminGetTokenBalance,
  adminCheckPhotoQuality,
  adminProcessPhoto 
} from '@/lib/api/nano-banana'

// 1. Verificar saldo de tokens
const balance = await adminGetTokenBalance()
console.log(`Saldo: ${balance.balance} tokens`)

// 2. Verificar qualidade da foto
const quality = await adminCheckPhotoQuality(photoId)
if (!quality.can_process) {
  alert("Foto não pode ser processada: " + quality.issues[0].message)
  return
}

// 3. Processar (deduz 100 tokens)
const result = await adminProcessPhoto(
  photoId,
  "Melhorar iluminação e cores",
  { style: "professional" }
)

console.log("Foto processada!")
console.log(`URL: ${result.processed_photo_url}`)
console.log(`Tokens restantes: ${result.tokens_remaining}`)
```

---

## 🔐 PERMISSÕES

### **Álbums - Qualquer usuário autenticado**
```
POST   /api/albums              ✅ Autenticado = Pode criar
POST   /api/photos              ✅ Autenticado = Pode upload
GET    /api/albums              ✅ Público = Pode listar
```

### **Nano Banana - Apenas PHOTOGRAPHER**
```
GET    /api/nano-banana/tokens  ✅ Autenticado = Pode ver saldo
POST   /api/nano-banana/photos/{id}/process  
       ✅ Autenticado
       ✅ Role = PHOTOGRAPHER
       ✅ Tokens >= 100
```

---

## 📊 BANCO DE DADOS

### **Tabelas do Sistema**
```sql
-- Existentes (para álbuns)
├─ users
├─ albums
└─ photos

-- Novas (apenas Nano Banana)
├─ nano_banana_tokens         ← Saldo de cada usuário
└─ nano_banana_transactions   ← Histórico de processamentos
```

**Nada foi alterado nos álbuns/fotos!**

---

## ✅ CHECKLIST DE IMPLEMENTAÇÃO

- [x] Endpoint: GET /api/nano-banana/tokens
- [x] Endpoint: GET /api/nano-banana/photos/{id}/quality-check
- [x] Endpoint: POST /api/nano-banana/photos/{id}/process
- [x] Endpoint: GET /api/nano-banana/transactions
- [x] Endpoint: POST /api/nano-banana/upgrade-plan
- [x] Modelo: NanoBananaTokens (BD)
- [x] Modelo: NanoBananaTransaction (BD)
- [x] Serviço: NanoBananaService (lógica)
- [x] Serviço: QualityFilterService (validação)
- [x] Cliente: GoogleGeminiClient (IA)
- [x] Cliente: GoogleOAuthService (autenticação)
- [x] Frontend: Componente TokenDisplay
- [x] Frontend: Componente QualityChecker
- [x] Frontend: API client nano-banana.ts
- [ ] TODO: Download foto do S3
- [ ] TODO: Upload foto processada para S3
- [ ] TODO: Integração com Mercado Pago
- [ ] TODO: Notificações (email/SMS)

---

## 🎓 RESUMO FINAL

✅ **Nano Banana é um serviço COMPLETAMENTE SEPARADO**

1. Álbuns e Fotos = GRATUITO
2. Processamento com IA = PAGO (tokens)
3. Endpoints diferentes
4. Serviços diferentes
5. Bancos diferentes
6. Permissões diferentes

**Funciona assim:**
- Usuário usa sistema de álbuns GRATUITAMENTE
- Se quiser usar IA, compra tokens
- Deduz tokens ao processar
- Pode ver histórico de processamentos
