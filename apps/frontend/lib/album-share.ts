import { getSiteUrl } from "@/lib/site-url"
import { toast } from "@/lib/utils/toast"

export function getAlbumShareUrl(albumId: string): string {
  if (typeof window !== "undefined") {
    return `${window.location.origin}/album/${albumId}`
  }
  return `${getSiteUrl()}/album/${albumId}`
}

export function getAlbumShareMessage(albumName?: string, url?: string): string {
  const name = albumName?.trim() || "álbum"
  return url ? `Veja suas fotos do álbum ${name}: ${url}` : `Veja suas fotos do álbum ${name}`
}

export function openWhatsappAlbumShare(url: string, albumName?: string): void {
  const text = encodeURIComponent(getAlbumShareMessage(albumName, url))
  window.open(`https://wa.me/?text=${text}`, "_blank", "noopener,noreferrer")
}

export async function copyAlbumShareLink(url: string): Promise<boolean> {
  try {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(url)
    } else if (typeof document !== "undefined") {
      const input = document.createElement("input")
      input.value = url
      document.body.appendChild(input)
      input.select()
      document.execCommand("copy")
      document.body.removeChild(input)
    } else {
      return false
    }
    toast.success("Link copiado", {
      description: "Cole onde quiser para compartilhar o álbum.",
    })
    return true
  } catch {
    toast.error("Não foi possível copiar o link")
    return false
  }
}

export async function nativeShareAlbum(url: string, albumName?: string): Promise<boolean> {
  const title = albumName?.trim() || "Álbum"
  const text = getAlbumShareMessage(albumName, url)
  try {
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      await navigator.share({ title, text, url })
      return true
    }
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") return true
  }
  return false
}
