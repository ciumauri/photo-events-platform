# Tasks: Eventos disponíveis e inscrições com aprovação

> **Contexto (Lipe Garcia / referência Banlek):** Fotógrafos descobrem eventos na plataforma, **se inscrevem**, o **dono autoriza**, e só então enviam fotos. Receita vai ao dono; repasse aos fotógrafos é manual (sem split % na plataforma).

## Decisões alinhadas

| Tema | Decisão |
|------|---------|
| Dono recebe vendas | `photographer_id` do álbum (já existente) |
| Fotógrafo colaborador | Só upload, sem financeiro (já existente) |
| Convite e-mail/link | Mantém associação **imediata** |
| Inscrição aberta | Nova fila **PENDING → APPROVED/REJECTED** |
| Split % fotógrafo | **Não implementar** (sem tags 70% etc.) |

## Implementado neste épico (E1–E3)

- [x] `accepts_enrollments` no álbum raiz
- [x] Tabela `album_enrollments` (PENDING / APPROVED / REJECTED)
- [x] APIs: disponíveis, inscrever, listar/aprovar/rejeitar, minhas inscrições
- [x] UI: `/eventos-disponiveis`, `/minhas-inscricoes`, aprovação no dialog do álbum

## Pendente (fases futuras)

- [ ] Nav mobile estilo Banlek (Financeiro / Eventos separados)
- [ ] Card rico de evento (público estimado, faixa de datas)
- [ ] Notificação e-mail ao aprovar/rejeitar inscrição
