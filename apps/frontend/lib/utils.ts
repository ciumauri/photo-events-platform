import { twMerge as twMergeFn } from 'tailwind-merge'
import { clsx, type ClassValue } from 'clsx'
import type { Album } from './types'

export function cn(...inputs: ClassValue[]) {
  return twMergeFn(clsx(inputs));
}

/** URLs presigned S3/R2 (query X-Amz-*) mudam a cada request — não passar pelo otimizador Next/Image. */
export function isPresignedStorageUrl(url: string): boolean {
  return /[?&]X-Amz-/i.test(url)
}

/** Host do CDN público (R2 custom domain). Fallback para produção. */
export function getStorageCdnHost(): string {
  const fromEnv = (process.env.NEXT_PUBLIC_STORAGE_CDN_HOST || "").trim()
  return fromEnv || "cdn.registraae.com"
}

/** URL estável servida pelo CDN público — carregar direto, sem /_next/image (evita 502 em Docker/Vercel). */
export function isPublicStorageCdnUrl(url: string): boolean {
  if (!url.startsWith("http")) return false
  try {
    const host = new URL(url).hostname.toLowerCase()
    const cdnHost = getStorageCdnHost().toLowerCase()
    if (host === cdnHost) return true
    if (host.endsWith(".r2.dev")) return true
    if (host.endsWith(".r2.cloudflarestorage.com")) return true
    return false
  } catch {
    return false
  }
}

export function shouldUseUnoptimizedImage(url: string): boolean {
  if (url.startsWith("blob:")) return true
  if (!url.startsWith("http") || url.includes("localhost")) return false
  if (isPresignedStorageUrl(url)) return true
  if (isPublicStorageCdnUrl(url)) return true
  return false
}

/** Path interno seguro para redirecionamento pós-login (evita open redirect). */
export function getSafeRedirectPath(path: string | null | undefined, fallback = "/"): string {
  if (!path || typeof path !== "string") return fallback
  const trimmed = path.trim()
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) return fallback
  return trimmed
}

// Export twMerge para uso direto quando necessário
export { twMergeFn as twMerge };

/** Normaliza valores vindos da API (bool, 1/0, "true", camelCase vs snake). */
export function coerceBooleanish(value: unknown): boolean {
  if (value === true || value === 1) return true
  if (value === false || value === 0 || value == null) return false
  if (typeof value === "string") {
    const s = value.trim().toLowerCase()
    return s === "true" || s === "1" || s === "yes" || s === "on"
  }
  return false
}

/** Ordenação alfabética (pt-BR), ignorando maiúsculas e acentos na comparação base. */
export function compareByNameAsc(a: string, b: string): number {
  return a.localeCompare(b, "pt-BR", { sensitivity: "base" })
}

/** Álbum em que o link público da página do álbum já permite ver/descarregar sem compra. */
export function albumAllowsPublicAlbumSharePage(album: Album): boolean {
  const raw = album as Album & { allow_free_download?: unknown }
  const allowFree =
    coerceBooleanish(album.allowFreeDownload) || coerceBooleanish(raw.allow_free_download)
  const price = album.pricePerPhoto
  const priceZero =
    typeof price === "number" &&
    Number.isFinite(price) &&
    (price === 0 || Math.abs(Number(price)) < 1e-9)
  return allowFree || priceZero
}
