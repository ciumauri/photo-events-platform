import { getSiteUrl } from "@/lib/site-url"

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

export function openFacebookAlbumShare(url: string): void {
  window.open(
    `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`,
    "_blank",
    "noopener,noreferrer",
  )
}

export function openXAlbumShare(url: string, albumName?: string): void {
  const text = encodeURIComponent(albumName?.trim() ? `Álbum: ${albumName.trim()}` : "Registraaê")
  window.open(
    `https://twitter.com/intent/tweet?text=${text}&url=${encodeURIComponent(url)}`,
    "_blank",
    "noopener,noreferrer",
  )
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
