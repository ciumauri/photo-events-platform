/**
 * API functions para eventos
 */

import { API_BASE_URL, API_ENDPOINTS } from "./config"
import type { Event } from "../types"

export interface ApiEvent {
  id: string
  name: string
  date: string
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED"
  photographer_id: string
  created_at: string
}

/**
 * Converte evento da API para o tipo do frontend
 */
function mapApiEventToEvent(apiEvent: ApiEvent, photographerName?: string): Event {
  return {
    id: apiEvent.id,
    name: apiEvent.name,
    date: new Date(apiEvent.date),
    location: "São Paulo, SP", // TODO: Adicionar location no backend
    coverImage: `https://images.unsplash.com/photo-1519741497674-611481863552?w=800&q=80`, // TODO: Adicionar coverImage no backend
    photographerId: apiEvent.photographer_id,
    photographerName: photographerName || "Fotógrafo",
    totalPhotos: 0, // TODO: Buscar contagem de fotos
    pricePerPhoto: 12, // TODO: Buscar preço do backend
    category: "casamento", // TODO: Adicionar category no backend
  }
}

/**
 * Busca todos os eventos
 */
export async function fetchEvents(): Promise<Event[]> {
  try {
    const response = await fetch(`${API_BASE_URL}${API_ENDPOINTS.events}`, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
      },
      cache: "no-store",
    })

    if (!response.ok) {
      throw new Error(`Failed to fetch events: ${response.statusText}`)
    }

    const data: ApiEvent[] = await response.json()
    
    // Filtrar apenas eventos publicados
    const publishedEvents = data.filter((event) => event.status === "PUBLISHED")
    
    return publishedEvents.map((event) => mapApiEventToEvent(event))
  } catch (error) {
    console.error("Error fetching events:", error)
    throw error
  }
}

/**
 * Busca um evento por ID
 */
export async function fetchEventById(id: string): Promise<Event | null> {
  try {
    const response = await fetch(`${API_BASE_URL}${API_ENDPOINTS.event(id)}`, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
      },
      cache: "no-store",
    })

    if (!response.ok) {
      if (response.status === 404) {
        return null
      }
      throw new Error(`Failed to fetch event: ${response.statusText}`)
    }

    const data: ApiEvent = await response.json()
    return mapApiEventToEvent(data)
  } catch (error) {
    console.error("Error fetching event:", error)
    throw error
  }
}
