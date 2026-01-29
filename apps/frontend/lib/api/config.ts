/**
 * Configuração da API
 */

// URL base da API
// Em produção: https://api.registraae.com
// Em desenvolvimento: http://localhost:8000
export const getApiBaseUrl = () => {
  // Prioridade 1: Variável de ambiente NEXT_PUBLIC_SERVER_URL (ou NEXT_PUBLIC_API_URL para compatibilidade)
  const envUrl = process.env.NEXT_PUBLIC_SERVER_URL || process.env.NEXT_PUBLIC_API_URL

  // Se a URL do ambiente for do Docker (backend:8000), usar localhost
  if (envUrl && envUrl.includes("backend:8000")) {
    return "http://localhost:8000"
  }

  // Usar variável de ambiente se definida
  if (envUrl) {
    return envUrl
  }

  // No cliente, verificar hostname
  if (typeof window !== 'undefined') {
    const hostname = window.location.hostname
    if (hostname !== 'localhost' && hostname !== '127.0.0.1' && !hostname.includes('localhost')) {
      return 'https://api.registraae.com'
    }
    return 'http://localhost:8000'
  }

  // No servidor (SSR): verificar se está em produção
  // No Vercel, sempre usar produção
  if (process.env.VERCEL || process.env.NEXT_PUBLIC_VERCEL_URL) {
    return 'https://api.registraae.com'
  }

  // Se NODE_ENV for production, usar produção
  if (process.env.NODE_ENV === 'production') {
    return 'https://api.registraae.com'
  }

  // Desenvolvimento local (servidor)
  return 'http://localhost:8000'
}

// Exportar como constante
// IMPORTANTE: No Vercel, configure NEXT_PUBLIC_SERVER_URL=https://api.registraae.com
// Isso garante que funciona tanto no SSR quanto no cliente
export const API_BASE_URL = getApiBaseUrl()

export const API_ENDPOINTS = {
  events: "/api/events/",  // Com trailing slash para evitar redirect
  event: (id: string) => `/api/events/${id}`,
  photographer: (id: string) => `/api/photographers/${id}`,
  photographerEvents: (id: string) => `/api/photographers/${id}/events`,
  photographerBySlug: (slug: string) => `/api/photographers/by-slug/${encodeURIComponent(slug)}`,
  photographerEventsBySlug: (slug: string) => `/api/photographers/by-slug/${encodeURIComponent(slug)}/events`,
  photos: "/api/photos/",
  photo: (id: string) => `/api/photos/${id}`,
  photoDownload: (id: string) => `/api/photos/${id}/download`,
  uploadPhoto: (eventId: string) => `/api/photos/upload/${eventId}`,
  photosByEvent: (eventId: string) => `/api/photos/event/${eventId}`,
  orders: "/api/orders/",
  health: "/health",
} as const
