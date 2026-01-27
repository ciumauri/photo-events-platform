/**
 * Configuração da API
 */

// URL base da API
// Em produção: https://api.registraae.com
// Em desenvolvimento: http://localhost:8000
const getApiBaseUrl = () => {
  const envUrl = process.env.NEXT_PUBLIC_API_URL

  // Se a URL do ambiente for do Docker (backend:8000), usar localhost
  if (envUrl && envUrl.includes("backend:8000")) {
    return "http://localhost:8000"
  }

  // Usar variável de ambiente se definida
  // Em produção, usar https://api.registraae.com (via Vercel)
  // Em desenvolvimento, usar http://localhost:8000
  if (envUrl) {
    return envUrl
  }

  // Detectar ambiente: se não for localhost, usar produção
  if (typeof window !== 'undefined') {
    const hostname = window.location.hostname
    if (hostname !== 'localhost' && hostname !== '127.0.0.1') {
      // SSL configurado diretamente no servidor
      return 'https://api.registraae.com'
    }
  }

  return 'http://localhost:8000'
}

export const API_BASE_URL = getApiBaseUrl()

export const API_ENDPOINTS = {
  events: "/api/events",
  event: (id: string) => `/api/events/${id}`,
  photos: "/api/photos",
  photo: (id: string) => `/api/photos/${id}`,
  uploadPhoto: (eventId: string) => `/api/photos/upload/${eventId}`,
  photosByEvent: (eventId: string) => `/api/photos/event/${eventId}`,
  orders: "/api/orders",
  health: "/health",
} as const
