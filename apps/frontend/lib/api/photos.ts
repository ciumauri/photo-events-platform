/**
 * API functions para fotos
 */

import { API_BASE_URL, API_ENDPOINTS } from "./config"
import type { Photo } from "../types"

export interface ApiPhoto {
  id: string
  event_id: string
  watermark_path: string
  original_path: string
  created_at: string
}

/**
 * Converte foto da API para o tipo do frontend
 */
function mapApiPhotoToPhoto(apiPhoto: ApiPhoto, price: number = 12, isPurchased: boolean = false): Photo {
  return {
    id: apiPhoto.id,
    eventId: apiPhoto.event_id,
    thumbnailUrl: apiPhoto.watermark_path || "/placeholder.svg",
    price,
    isPurchased,
    purchasedAt: isPurchased ? new Date() : undefined,
  }
}

/**
 * Busca fotos de um evento
 */
export async function fetchPhotosByEventId(eventId: string): Promise<Photo[]> {
  try {
    // TODO: Implementar endpoint /api/photos?event_id=xxx no backend
    // Por enquanto, retornamos array vazio
    // Quando o endpoint estiver pronto, usar:
    // const response = await fetch(`${API_BASE_URL}${API_ENDPOINTS.photos}?event_id=${eventId}`)
    
    // Placeholder - retorna array vazio até implementar endpoint
    return []
  } catch (error) {
    console.error("Error fetching photos:", error)
    throw error
  }
}

/**
 * Busca uma foto por ID
 */
export async function fetchPhotoById(id: string): Promise<Photo | null> {
  try {
    // TODO: Implementar endpoint /api/photos/:id no backend
    return null
  } catch (error) {
    console.error("Error fetching photo:", error)
    throw error
  }
}
