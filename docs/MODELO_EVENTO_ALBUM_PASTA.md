# Modelo de domínio: Evento ≠ Álbum

> **Correção de produto (Lipe / Banlek):** Evento e álbum são entidades **diferentes**. Um evento pode ter **milhares de álbuns**; cada álbum pode ter **milhares de pastas**. Fotos ficam nas pastas (folha da árvore).

## Hierarquia alvo

```
Evento (ex.: São João 2026)
├── metadados: datas, local, descrição/regras, inscrições, capa
├── Álbum (ex.: São Gonçalo)
│   ├── preço, categoria, vitrine, desconto progressivo
│   ├── Pasta (ex.: dia 1)
│   │   └── Fotos ← upload aqui
│   └── Pasta (ex.: dia 2)
├── Álbum (ex.: Niterói)
│   └── Pasta (...)
└── Álbum (...)
```

| Entidade | Papel | Quem cria | Escala |
|----------|--------|-----------|--------|
| **Evento** | Container comercial e operacional (inscrições, carteira, vitrine “Eventos disponíveis”) | Organizador | 1 evento → N álbuns |
| **Álbum** | Agrupamento lógico dentro do evento (equipe, dia, fotógrafo principal…) | Organizador | 1 álbum → N pastas |
| **Pasta** | Onde as fotos são enviadas (folha) | Organizador | 1 pasta → N fotos |

## O que temos hoje (incorreto para o produto)

Historicamente a tabela `events` foi **renomeada** para `albums` (migration `g9b2c3d4e5f6`). Tudo virou “álbum”:

- “Evento” na UI = álbum raiz + `allows_subalbums`
- “Pasta” = subálbum (`parent_album_id`, **1 nível só**)
- Inscrições / membros / convites amarrados ao **álbum**, não ao evento

Isso **não escala** para milhares de álbuns/pastas nem bate com o Banlek.

## Modelo de dados proposto

### Tabela `events` (reintroduzir)

```
events
  id, organizer_id (FK users), name, description
  location, start_date, end_date
  status (DRAFT | PUBLISHED | ARCHIVED)
  category, category_slug
  price_per_photo, allow_free_download, allow_progressive_discount
  accepts_enrollments, visible_in_public_list
  cover_image, created_at, deleted_at
```

### Tabela `albums` (ajustar)

```
albums
  id, event_id (FK events, NOT NULL para álbuns de evento)
  name, date, status, ...
  allows_folders (ex allows_subalbums)
  -- preço pode herdar do evento ou override local (decidir)
  parent_album_id → REMOVER ou reservar só para pastas dentro do álbum
```

### Tabela `album_folders` (ou pastas como filho do álbum)

Opção A — reutilizar `albums` com `event_id` + `album_id` pai pasta:

```
albums.event_id     → evento
albums.parent_album_id → pasta dentro do álbum (álbum raiz tem parent NULL e album_id implícito)
```

Opção B — tabela explícita `album_folders` (mais claro):

```
album_folders
  id, album_id (FK), name, date, sort_order, created_at
photos.album_folder_id
```

**Recomendação:** Opção B ou renomear mentalmente: `albums` = álbum do evento, `folders` = antigo subálbum, **3 níveis fixos** (evento → álbum → pasta).

### Permissões (mover para evento)

| Tabela atual | Mover para |
|--------------|------------|
| `album_members` | `event_members` (upload em qualquer pasta do evento, ou escopo por álbum — definir) |
| `album_enrollments` | `event_enrollments` |
| `album_invitations` | `event_invitations` |

**Financeiro:** carteira / saque por **evento** (organizador), não por álbum solto — alinhar com “quem recebe é o dono do evento”.

### Álbum avulso (sem evento)

Fotógrafo independente continua podendo ter `albums` com `event_id NULL` (casamento próprio, etc.) — fora do fluxo “organizador + equipe”.

---

## Fases de implementação

### Fase 1 — Schema e migração de dados
- [ ] Criar tabela `events`
- [ ] `albums.event_id` (nullable)
- [ ] Renomear/conceituar subálbuns → **pastas** (`album_folders` ou 3º nível claro)
- [ ] Script: álbuns raiz com `accepts_enrollments` → viram `events`; filhos viram álbuns/pastas
- [ ] Migrar `album_enrollments` → `event_enrollments`

### Fase 2 — Backend API
- [ ] CRUD `/api/events`
- [ ] CRUD `/api/events/{id}/albums`
- [ ] CRUD `/api/albums/{id}/folders`
- [ ] Upload em `folder_id`
- [ ] `GET /api/events/available`, inscrição/aprovação no **evento**
- [ ] Permissões: `can_upload(user, folder_id)` via membership no evento
- [ ] Dashboard/carteira: saldo por **evento**

### Fase 3 — Frontend
- [ ] **Meus eventos** → criar/editar evento (não “novo álbum” para organizador)
- [ ] Dentro do evento: gerir álbuns → pastas
- [ ] **Eventos disponíveis** lista `events`, não `albums`
- [ ] **Enviar fotos** / inscrições no nível evento
- [ ] Remover copy “evento = álbum” dos formulários

### Fase 4 — Deprecar atalhos legados
- [ ] `accepts_enrollments` em `albums` → remover após migração
- [ ] Ajustar home pública (listar eventos vs álbuns avulsos)

---

## Decisões em aberto

1. **Inscrição aprovada** dá acesso a **todo o evento** ou só a álbuns escolhidos pelo organizador?
2. **Preço** único no evento ou por álbum/pasta?
3. **Paginação** obrigatória na listagem (milhares de álbuns/pastas)?
4. **Migração** de produção: converter álbuns existentes 1:1 em eventos ou só novos clientes?

---

## Estado atual do código (temporário)

Até a Fase 1 existir, o MVP de inscrições em `albums` é um **atalho** — funcional para demo, **não** é o modelo final. Não documentar para o cliente como “criar evento = criar álbum”.
