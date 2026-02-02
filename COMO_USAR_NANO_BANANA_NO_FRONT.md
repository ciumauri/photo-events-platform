# 🎯 Como Usar Nano Banana no Frontend

## ⚠️ IMPORTANTE: Nano Banana é APENAS para FOTÓGRAFOS

Nano Banana é uma ferramenta para o **FOTÓGRAFO** usar antes de disponibilizar as fotos para venda.

### Fluxo Correto:
```
1. Fotógrafo cria álbum
2. Fotógrafo faz upload de fotos (fotos brutas, sem edição)
3. Fotógrafo usa Nano Banana para melhorar as fotos com IA
4. Fotos melhoradas ficam prontas para venda
5. Cliente final compra/baixa as fotos já processadas
```

## 📍 Onde o Botão Está

### **Botão "Melhorar com IA"** 
Aparece **APENAS** quando você é o DONO (FOTÓGRAFO) visualizando suas próprias fotos:

- Você (fotógrafo) clica em uma foto do seu álbum
- Modal abre
- Botão roxo "Melhorar com IA" aparece no canto inferior direito
- Clica e abre interface para processar com IA

**Cliente final NÃO vê este botão** - ele já recebe as fotos prontas.

---

## 🔘 Onde Clicar - PASSO A PASSO (FOTÓGRAFO)

### **Passo 1: Ir para Meus Álbuns**
```
Menu → "Meus Álbuns" (apenas para fotógrafos)
```

### **Passo 2: Abrir Álbum**
```
Clique no álbum que quer editar
```

### **Passo 3: Abrir Foto Para Editar**
```
Clique em qualquer foto do álbum
(Modal abre mostrando a foto grande)

IMPORTANTE: Você é o dono, então verá o botão Nano Banana
```

### **Passo 4: Clicar em "Melhorar com IA"**
```
Na barra inferior do modal, você verá:
[Selecionar Fotos] [Deletar Foto] [Melhorar com IA] ✨
                                  ↑ Clique aqui
```

### **Passo 5: Verificar Qualidade da Foto**
```
Uma janela abre:
┌─────────────────────────┐
│ Verificar Qualidade     │
├─────────────────────────┤
│ [Verificar Qualidade]   │
└─────────────────────────┘

Clique no botão azul
```

### **Passo 6: Ver Resultado da Verificação**
```
Aparecem 2 casos:

✅ PASSOU: (foto verde)
   └─ [Voltar] [Processar Foto]
   └─ Foto está pronta para processar com IA
      
❌ NÃO PASSOU: (foto vermelha)
   └─ Mostra problema (desfoque, duplicata, etc)
   └─ Recomendação: refaça a foto
   └─ [Voltar]
```

### **Passo 7: Processar com IA (se passou)**
```
┌────────────────────────────────┐
│ Processar Foto com IA          │
├────────────────────────────────┤
│ O que você quer fazer?         │
│ ┌──────────────────────────┐   │
│ │ Melhorar iluminação e    │   │
│ │ cores                    │   │
│ └──────────────────────────┘   │
│                                │
│ Estilo:                        │
│ ┌──────────────────────────┐   │
│ │ [Profissional ▼]         │   │
│ └──────────────────────────┘   │
│                                │
│ [Cancelar] [Processar ✨]      │
│            (100 tokens)        │
└────────────────────────────────┘

Modificar o prompt se quiser, escolher estilo e clicar em "Processar"
```

### **Passo 8: Resultado Final**
```
✅ Foto processada com sucesso!

Mostra:
• Foto antes (original, sua)
• Foto depois (processada com IA)
• Tokens usados: 100
• Tokens restantes: X

[Fechar] [Baixar] ← Clique para salvar no PC
```

### **Passo 9: Publicar Foto Processada**
```
Agora a foto está pronta!
Você pode:
1. Deixar a foto processada no álbum
2. Definir preço e colocar à venda
3. Cliente compra e recebe a foto já melhorada com IA

🎉 Pronto! Você economizou tempo não editando manualmente!
```

---

## 💻 Para Desenvolvedores - Como Integrar

### **1. Importar os Componentes**
```typescript
import { TokenDisplay } from '@/components/NanoBanana/TokenDisplay'
import { QualityChecker } from '@/components/NanoBanana/QualityChecker'
import { PhotoProcessor } from '@/components/NanoBanana/PhotoProcessor'
```

### **2. Adicionar no PhotoModal**
```typescript
// No seu componente de modal de foto, passar callback:
<PhotoModal
  photo={photo}
  isOpen={isOpen}
  onClose={onClose}
  onNanoBanana={(photo) => {
    // Abrir interface Nano Banana com a foto
    handleOpenNanoBanana(photo)
  }}
/>
```

### **3. Exemplo Completo de Integração**
```typescript
'use client'

import { useState } from 'react'
import { PhotoModal } from '@/components/photo-modal'
import { QualityChecker } from '@/components/NanoBanana/QualityChecker'
import { PhotoProcessor } from '@/components/NanoBanana/PhotoProcessor'

export function MinhasPagina() {
  const [viewingPhoto, setViewingPhoto] = useState(null)
  const [nanoBananaPhoto, setNanoBananaPhoto] = useState(null)
  const [showProcessor, setShowProcessor] = useState(false)

  const handleNanoBanana = (photo) => {
    setNanoBananaPhoto(photo)
    // Mostra verificação de qualidade
  }

  return (
    <>
      {/* Modal Normal de Foto */}
      <PhotoModal
        photo={viewingPhoto}
        isOpen={!!viewingPhoto}
        onClose={() => setViewingPhoto(null)}
        onNanoBanana={handleNanoBanana}  {/* ⭐ IMPORTANTE */}
      />

      {/* Modal do Nano Banana */}
      {nanoBananaPhoto && !showProcessor && (
        <div className="modal">
          <QualityChecker
            photoId={nanoBananaPhoto.id}
            onProcessClick={() => setShowProcessor(true)}
          />
        </div>
      )}

      {nanoBananaPhoto && showProcessor && (
        <div className="modal">
          <PhotoProcessor
            photoId={nanoBananaPhoto.id}
            onClose={() => setNanoBananaPhoto(null)}
          />
        </div>
      )}
    </>
  )
}
```

---

## 🎨 Componentes Disponíveis

### **TokenDisplay**
Mostra o saldo de tokens do usuário
```typescript
<TokenDisplay />
```

### **QualityChecker**
Verifica se a foto pode ser processada
```typescript
<QualityChecker 
  photoId="uuid"
  onProcessClick={() => {}}
/>
```

### **PhotoProcessor**
Interface para processar a foto com IA
```typescript
<PhotoProcessor 
  photoId="uuid"
  onSuccess={(result) => {}}
  onClose={() => {}}
/>
```

---

## 🌐 Páginas Que Já Têm Integração

✅ `/meus-albuns` - PhotoModal tem botão Nano Banana para fotógrafo
✅ `/nano-banana` - Dashboard Nano Banana com teste completo

❌ Página de álbum público (`/album/[id]`) - NÃO precisa (clientes não veem botão)
❌ `/minhas-fotos` - NÃO precisa (clientes não veem botão)

---

## 📝 Exemplo: Arquivo de Integração

Veja: `app/album/[id]/album-page-with-nanobana.tsx`

Este arquivo mostra exatamente como integrar em qualquer página que mostre fotos.

---

## 🚀 Quick Start

**Para usar em qualquer página com fotos:**

1. Importar `PhotoModal` normalmente
2. Adicionar estado para `nanoBananaPhoto`
3. Passar `onNanoBanana` handler
4. Renderizar `QualityChecker` e `PhotoProcessor` condicionalmente
5. Pronto! 🎉

Veja o exemplo em `album-page-with-nanobana.tsx`
