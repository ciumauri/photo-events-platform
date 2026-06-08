# Tasks: Fotógrafos colaboradores em álbuns de eventos

> **Contexto (WhatsApp / Lipe Garcia):** O organizador cria o evento e os álbuns/pastas com antecedência. Fotógrafos convidados (com cadastro) entram na plataforma e **só adicionam fotos** — **sem acesso a valores, preços ou financeiro**. Objetivo: eliminar o fluxo manual de receber arquivos, baixar e reenviar.

## Diagnóstico do estado atual

| Requisito | Status |
|-----------|--------|
| Cadastro de fotógrafos (`PHOTOGRAPHER`) | ✅ Existe |
| Criar álbum/evento com subpastas | ✅ Existe (`allows_subalbums`, `parent_album_id`) |
| Upload de fotos | ✅ Existe |
| Associar fotógrafos a álbum de terceiros | ❌ Não existe |
| Permissão upload-only | ❌ Não existe |
| Ocultar preço/financeiro de colaborador | ❌ Não existe |
| Papel de organizador | ❌ Não existe (só copy em `/quem-somos`) |

**Bloqueio principal:** upload exige `album.photographer_id == current_user.id` em `photo_service._validate_album`. Um fotógrafo convidado sempre recebe *"Álbum não pertence ao fotógrafo"*.

---

## Modelo proposto

```
users (PHOTOGRAPHER | ORGANIZER | CLIENT | ADMIN)
  └── albums (photographer_id = dono financeiro / organizador)
        └── album_members (user_id, permission: OWNER | UPLOAD)
              └── photos
```

- **`photographer_id` no álbum** continua sendo o **dono** (organizador): recebe vendas, vê dashboard, define preço.
- **`album_members`** liga fotógrafos convidados com permissão `UPLOAD`.
- Fotógrafo convidado vê álbum em **"Álbuns para enviar"**, não em **"Meus álbuns"** (onde é dono).

---

## Fase 1 — Backend: schema e permissões

### Task 1.1 — Migration `album_members`

**Arquivos:** `apps/backend/app/models/album_member.py`, `alembic/versions/…`

- [ ] Criar tabela `album_members`:
  - `id` (UUID PK)
  - `album_id` (FK → albums, ON DELETE CASCADE)
  - `user_id` (FK → users, ON DELETE CASCADE)
  - `permission` (enum: `OWNER`, `UPLOAD`) — default `UPLOAD`
  - `invited_by` (FK → users, nullable)
  - `created_at`
  - UNIQUE (`album_id`, `user_id`)
- [ ] Índices em `album_id` e `user_id`
- [ ] Model SQLAlchemy + relationship em `Album` e `User`

**Critério de aceite:** migration sobe/desce; testes de modelo passam.

---

### Task 1.2 — Serviço de permissões por álbum

**Arquivos:** `apps/backend/app/services/album_permission_service.py`

- [ ] `can_upload(user_id, album_id) -> bool` — dono OU membro `UPLOAD`
- [ ] `can_manage(user_id, album_id) -> bool` — dono OU membro `OWNER` (futuro)
- [ ] `is_owner(user_id, album_id) -> bool` — `album.photographer_id == user_id`
- [ ] `get_permission(user_id, album_id) -> Permission | None`

**Critério de aceite:** unit tests cobrindo dono, membro UPLOAD, usuário sem vínculo.

---

### Task 1.3 — Ajustar validação de upload

**Arquivos:** `apps/backend/app/services/photo_service.py`, `apps/backend/app/api/photos.py`

- [ ] Substituir checagem `photographer_id == current_user.id` por `can_upload()`
- [ ] Manter regra de álbum-pasta raiz (sem upload direto)
- [ ] Atualizar testes em `test_photos_api.py`

**Critério de aceite:** fotógrafo membro consegue `POST /api/photos/upload/{album_id}`; não-membro recebe 403.

---

### Task 1.4 — Schemas de resposta condicionais (ocultar financeiro)

**Arquivos:** `apps/backend/app/schemas/album.py`, `apps/backend/app/services/album_service.py`

- [ ] Criar `AlbumPublicResponse` (sem `price_per_photo`, `allow_free_download`, etc.) para colaboradores UPLOAD
- [ ] `GET /api/albums/{id}` retorna schema completo para dono/admin; schema reduzido para colaborador UPLOAD
- [ ] Garantir que colaborador **não** acessa rotas de dashboard/carteira do álbum alheio

**Critério de aceite:** colaborador UPLOAD não recebe `price_per_photo` na API; dono continua recebendo.

---

## Fase 2 — Backend: APIs de associação

### Task 2.1 — CRUD de membros (dono do álbum)

**Arquivos:** `apps/backend/app/api/album_members.py`, `apps/backend/app/repositories/album_member_repository.py`

| Método | Rota | Quem |
|--------|------|------|
| GET | `/api/albums/{id}/members` | Dono / ADMIN |
| POST | `/api/albums/{id}/members` | Dono / ADMIN |
| DELETE | `/api/albums/{id}/members/{user_id}` | Dono / ADMIN |

- [ ] Body do POST: `{ "email": "fotografo@email.com" }` ou `{ "user_id": "..." }`
- [ ] Se e-mail não cadastrado: retornar 404 com mensagem clara (*"Usuário precisa se cadastrar como fotógrafo"*)
- [ ] Impedir adicionar CLIENT como membro UPLOAD (só `PHOTOGRAPHER`)
- [ ] Impedir adicionar o próprio dono como membro

**Critério de aceite:** dono adiciona/remove fotógrafos; não-dono recebe 403.

---

### Task 2.2 — Listar álbuns colaborativos

**Arquivos:** `apps/backend/app/api/albums.py`

- [ ] Novo endpoint: `GET /api/albums/collaborating`
  - Retorna álbuns onde `user_id` está em `album_members` com `UPLOAD`
  - Schema reduzido (sem preço)
- [ ] Manter `GET /api/albums/mine` apenas para álbuns onde `photographer_id = user.id`

**Critério de aceite:** fotógrafo convidado vê álbum em `/collaborating`, não em `/mine`.

---

### Task 2.3 — (Opcional v2) Convite por link

**Arquivos:** nova tabela `album_invitations`, endpoint de aceite

- [ ] Token único, expiração configurável
- [ ] Link: `/convite/{token}` → cadastro/login → aceitar → vira membro UPLOAD

> **Nota:** pode ser adiado se associação por e-mail (Task 2.1) for suficiente no MVP.

---

## Fase 3 — Frontend: gestão pelo organizador

### Task 3.1 — UI "Gerenciar fotógrafos" no álbum

**Arquivos:** `apps/frontend/components/album-members-dialog.tsx`, `apps/frontend/lib/api/album-members.ts`

- [ ] Dialog na página do álbum (`album-page-client.tsx`) visível só para `isOwner`
- [ ] Listar membros atuais (nome, e-mail, data)
- [ ] Campo para adicionar por e-mail + botão remover
- [ ] Feedback quando e-mail não está cadastrado

**Critério de aceite:** organizador adiciona Lipe Garcia (fotógrafo cadastrado) ao álbum "Festa de São João em Mirimbal".

---

### Task 3.2 — Ajustar detecção de permissões na página do álbum

**Arquivos:** `apps/frontend/app/album/[id]/album-page-client.tsx`, `apps/frontend/lib/types.ts`

- [ ] Substituir `isOwner = user.id === album.photographerId` por:
  - `isOwner` — dono (CRUD, preço, membros, dashboard)
  - `canUpload` — dono OU colaborador UPLOAD
- [ ] Exibir `PhotoUpload` quando `canUpload`
- [ ] Ocultar formulário de preço, botões de editar/excluir álbum, stats financeiros para colaborador

**Critério de aceite:** colaborador vê só nome do evento, pastas e área de upload.

---

## Fase 4 — Frontend: fluxo do fotógrafo convidado

### Task 4.1 — Página "Álbuns para enviar"

**Arquivos:** `apps/frontend/app/albuns-para-enviar/page.tsx`, navegação (`header.tsx`, `bottom-nav.tsx`, `lib/routes.ts`)

- [ ] Nova rota protegida (`PHOTOGRAPHER`)
- [ ] Lista álbuns de `GET /api/albums/collaborating`
- [ ] Card com nome, data, local, capa — **sem preço**
- [ ] Link direto para upload (página do álbum ou subálbum)

**Critério de aceite:** fotógrafo convidado encontra o evento e sobe fotos sem ver valores.

---

### Task 4.2 — Restringir navegação do colaborador

**Arquivos:** `header.tsx`, `bottom-nav.tsx`, `dashboard/page.tsx`

- [ ] Colaborador UPLOAD **não** deve ver carteira/saques de álbuns alheios
- [ ] Dashboard continua mostrando só álbuns próprios (`/mine`)
- [ ] Item de menu "Álbuns para enviar" visível para `PHOTOGRAPHER`

**Critério de aceite:** fotógrafo convidado não acessa dados financeiros do organizador.

---

## Fase 5 — Testes e documentação

### Task 5.1 — Testes backend

- [ ] `test_album_members_api.py` — CRUD membros, permissões
- [ ] Atualizar `test_photos_api.py` — upload por colaborador
- [ ] Teste de schema reduzido (sem preço) para colaborador

### Task 5.2 — Testes frontend

- [ ] Teste de `album-members-dialog`
- [ ] Teste de visibilidade de upload para colaborador vs dono

### Task 5.3 — Documentação

- [ ] Atualizar `README.md` ou `docs/SWAGGER.md` com novos endpoints
- [ ] Fluxo operacional: organizador cria evento → cria pastas → convida fotógrafos → fotógrafos enviam

---

## Ordem de implementação sugerida (PRs)

| PR | Conteúdo | Dependência |
|----|----------|-------------|
| **PR 1** | Tasks 1.1 + 1.2 + 1.3 | — |
| **PR 2** | Tasks 1.4 + 2.1 + 2.2 | PR 1 |
| **PR 3** | Tasks 3.1 + 3.2 | PR 2 |
| **PR 4** | Tasks 4.1 + 4.2 | PR 3 |
| **PR 5** | Task 5.* (testes + docs) | PR 4 |
| **PR 6** (v2) | Task 2.3 convite por link | PR 4 |

---

## Fluxo alvo (São João — 4 cidades)

```mermaid
sequenceDiagram
    participant Org as Organizador
    participant Plat as Plataforma
    participant Foto as Fotógrafo convidado

    Org->>Plat: Cria álbum "São João 2026"
    Org->>Plat: Cria pastas (Mirimbal, Binibal, …)
    Org->>Plat: Associa fotógrafos por e-mail
    Foto->>Plat: Login (cadastro PHOTOGRAPHER)
    Foto->>Plat: "Álbuns para enviar" → pasta Mirimbal
    Foto->>Plat: Upload direto das fotos
    Note over Foto: Sem ver preço nem carteira
    Org->>Plat: Publica álbum e gerencia vendas
```

---

## Decisões confirmadas (2026-06-08)

1. **Organizador = fotógrafo dono do álbum** — sem novo role `ORGANIZER` no MVP.
2. **Colaborador não pode apagar fotos** — delete permanece exclusivo do dono (`photographer_id`).
3. **Associação por e-mail e convite por link** — ambos implementados.

---

## Decisões em aberto (validar com produto)

~~1. **Papel ORGANIZER vs PHOTOGRAPHER dono:**~~ **Resolvido:** MVP usa `PHOTOGRAPHER` como dono do álbum.

~~3. **Colaborador pode deletar próprias fotos?**~~ **Resolvido:** não.

~~4. **Notificação por e-mail ao convidar:**~~ Convite por link + e-mail implementados; notificação automática fica para v2.

---

## Estimativa de escopo

| Fase | Complexidade | ~Esforço |
|------|--------------|----------|
| Fase 1 (schema + permissões) | Média | 1–2 dias |
| Fase 2 (APIs associação) | Média | 1 dia |
| Fase 3 (UI organizador) | Média | 1 dia |
| Fase 4 (UI fotógrafo) | Baixa | 0,5–1 dia |
| Fase 5 (testes) | Média | 1 dia |
| **Total MVP** | | **~4–6 dias** |
