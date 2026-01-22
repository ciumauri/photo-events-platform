/**
 * Configuração da API
 */

// Usar variável de ambiente ou padrão para localhost
// No Docker, a variável NEXT_PUBLIC_API_URL deve ser configurada
export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"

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
