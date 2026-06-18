export type EventHubTab = "disponiveis" | "inscritos" | "meus" | "enviar"

export const EVENT_HUB_BASE = "/eventos"

export const EVENT_HUB_TABS: { id: EventHubTab; label: string }[] = [
  { id: "meus", label: "Meus eventos" },
  { id: "inscritos", label: "Eventos inscritos" },
  { id: "disponiveis", label: "Eventos disponíveis" },
  { id: "enviar", label: "Álbuns para enviar" },
]

const TAB_ALIASES: Record<string, EventHubTab> = {
  "": "meus",
  disponiveis: "disponiveis",
  "events-available": "disponiveis",
  inscritos: "inscritos",
  "events-registered": "inscritos",
  meus: "meus",
  "my-events": "meus",
  enviar: "enviar",
  "upload-albums": "enviar",
}

export function parseEventHubTab(raw: string | null | undefined): EventHubTab {
  const key = (raw ?? "").trim().toLowerCase()
  return TAB_ALIASES[key] ?? "meus"
}

export function eventHubHref(tab: EventHubTab): string {
  if (tab === "meus") return EVENT_HUB_BASE
  return `${EVENT_HUB_BASE}?tab=${tab}`
}

export function eventHubMeta(tab: EventHubTab): { title: string; description: string } {
  switch (tab) {
    case "inscritos":
      return {
        title: "Eventos",
        description:
          "Acompanhe suas inscrições em eventos de outros organizadores e o status de cada pedido.",
      }
    case "disponiveis":
      return {
        title: "Eventos",
        description:
          "Inscreva-se em eventos abertos. O organizador precisa autorizar antes de você enviar fotos.",
      }
    case "enviar":
      return {
        title: "Eventos",
        description:
          "Álbuns em que você foi aprovado ou convidado — envie fotos nas pastas do evento.",
      }
    default:
      return {
        title: "Eventos",
        description:
          "Crie e gerencie eventos que você organiza — álbuns, pastas e aprovação de fotógrafos.",
      }
  }
}
