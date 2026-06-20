/**
 * Configuração da API
 */

// URL base da API
// Em produção: https://api.registraae.com
// Em desenvolvimento: http://localhost:8000

/** Lógica pura para testes e para getApiBaseUrl */
export function getApiBaseUrlFromEnv(env: NodeJS.ProcessEnv, win: Window | undefined): string {
  const envUrl = env.NEXT_PUBLIC_SERVER_URL || env.NEXT_PUBLIC_API_URL

  if (envUrl && envUrl.includes("backend:8000")) {
    return "http://localhost:8000"
  }

  if (envUrl) {
    return envUrl
  }

  if (typeof win !== "undefined") {
    const hostname = win.location.hostname
    if (hostname !== "localhost" && hostname !== "127.0.0.1" && !hostname.includes("localhost")) {
      return "https://api.registraae.com"
    }
    return "http://localhost:8000"
  }

  if (env.VERCEL || env.NEXT_PUBLIC_VERCEL_URL) {
    return "https://api.registraae.com"
  }

  if (env.NODE_ENV === "production") {
    return "https://api.registraae.com"
  }

  return "http://localhost:8000"
}

export const getApiBaseUrl = () =>
  getApiBaseUrlFromEnv(process.env, typeof window !== "undefined" ? window : undefined)

// Exportar como constante
// IMPORTANTE: No Vercel, configure NEXT_PUBLIC_SERVER_URL=https://api.registraae.com
// Isso garante que funciona tanto no SSR quanto no cliente
export const API_BASE_URL = getApiBaseUrl()

export const API_ENDPOINTS = {
  albums: "/api/albums/",  // Com trailing slash para evitar redirect
  albumFacets: "/api/albums/facets",
  /** Opções de categoria (slug, label, enum) — fonte de verdade no backend */
  albumCategories: "/api/albums/categories",
  album: (id: string) => `/api/albums/${id}`,
  albumSubalbums: (id: string) => `/api/albums/${id}/subalbums`,
  photographer: (id: string) => `/api/photographers/${id}`,
  photographerAlbums: (id: string) => `/api/photographers/${id}/albums`,
  photographerBySlug: (slug: string) => `/api/photographers/by-slug/${encodeURIComponent(slug)}`,
  photographerAlbumsBySlug: (slug: string) => `/api/photographers/by-slug/${encodeURIComponent(slug)}/albums`,
  photos: "/api/photos/",
  photo: (id: string) => `/api/photos/${id}`,
  photoDownload: (id: string) => `/api/photos/${id}/download`,
  photosDownloadZip: "/api/photos/download-zip",
  photosShareDownloadLink: "/api/photos/share-download-link",
  photosShareDownload: "/api/photos/share-download",
  photosShareDownloadManifest: "/api/photos/share-download-manifest",
  uploadPhoto: (albumId: string) => `/api/photos/upload/${albumId}`,
  photosByAlbum: (albumId: string) => `/api/photos/album/${albumId}`,
  requeueAlbumPhotos: (albumId: string) => `/api/photos/album/${albumId}/requeue-pending`,
  photosPurchased: "/api/photos/purchased",
  orders: "/api/orders/",
  dashboardStats: "/api/dashboard/stats",
  dashboardWallet: "/api/dashboard/wallet",
  dashboardWithdrawals: "/api/dashboard/withdrawals",
  albumsMine: "/api/albums/mine",
  health: "/health",
} as const
