/**
 * Configuração da API
 */

// Sempre usar localhost:8000 quando rodando localmente
// As requisições do browser sempre precisam usar localhost, não o nome do serviço Docker
// Se a variável de ambiente contém "backend:8000" (Docker), substituir por localhost
const getApiBaseUrl = () => {
  const envUrl = process.env.NEXT_PUBLIC_API_URL
  
  // Se a URL do ambiente for do Docker (backend:8000), usar localhost
  if (envUrl && envUrl.includes("backend:8000")) {
    return "http://localhost:8000"
  }
  
  // Usar variável de ambiente se definida, senão usar localhost como padrão
  return envUrl || "http://localhost:8000"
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
