import { getSiteUrl } from "@/lib/site-url"
import { toast } from "@/lib/utils/toast"

export function getEventShareUrl(eventId: string): string {
  return `${getSiteUrl()}/evento/${eventId}`
}

export async function shareEventLink(eventId: string, eventName?: string): Promise<void> {
  const url = getEventShareUrl(eventId)
  const title = eventName?.trim() || "Evento"
  const text = `Confira o evento ${title} e inscreva-se como fotógrafo:`

  try {
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      await navigator.share({ title, text, url })
      return
    }
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") return
  }

  try {
    await navigator.clipboard.writeText(url)
    toast.success("Link copiado", {
      description: "Envie para fotógrafos se inscreverem no evento.",
    })
  } catch {
    toast.error("Não foi possível copiar o link")
  }
}
