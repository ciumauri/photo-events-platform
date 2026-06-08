# Tasks: Eventos disponíveis e inscrições com aprovação

> **⚠️ Modelo temporário:** Inscrições estão no **álbum** por limitação do schema atual. O modelo correto está em [`MODELO_EVENTO_ALBUM_PASTA.md`](MODELO_EVENTO_ALBUM_PASTA.md) — **evento ≠ álbum**. Refatoração planejada na Fase 1.

> **Contexto (Lipe Garcia / Banlek):** Fotógrafos descobrem **eventos**, inscrevem-se, organizador autoriza, depois enviam fotos em **pastas** dentro de **álbuns** do evento.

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
