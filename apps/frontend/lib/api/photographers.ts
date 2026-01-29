/**
 * API para página personalizada do fotógrafo
 */

import { API_BASE_URL, API_ENDPOINTS } from "./config"
import { mapApiEventToEvent } from "./events"
import type { Event } from "../types"
import type { ApiEvent } from "./events"

export interface PhotographerProfile {
  id: string
  email: string
  slug: string
}

/**
 * Busca o perfil público do fotógrafo
 */
export async function getPhotographer(id: string): Promise<PhotographerProfile | null> {
  try {
    const response = await fetch(`${API_BASE_URL}${API_ENDPOINTS.photographer(id)}`, {
      method: "GET",
      headers: { "Content-Type": "application/json" },
      cache: "no-store",
    })
    if (!response.ok) {
      if (response.status === 404) return null
      throw new Error(`Falha ao buscar fotógrafo: ${response.statusText}`)
    }
    const data = await response.json()
    return { id: data.id, email: data.email, slug: data.slug ?? data.email?.split("@")[0] ?? "fotografo" }
  } catch (error) {
    console.error("Error fetching photographer:", error)
    throw error
  }
}

/**
 * Busca os eventos publicados do fotógrafo (álbuns da página personalizada)
 */
export async function getPhotographerEvents(
  photographerId: string,
  photographerName?: string
): Promise<Event[]> {
  try {
    const response = await fetch(
      `${API_BASE_URL}${API_ENDPOINTS.photographerEvents(photographerId)}`,
      {
        method: "GET",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
      }
    )
    if (!response.ok) {
      if (response.status === 404) return []
      throw new Error(`Falha ao buscar eventos: ${response.statusText}`)
    }
    const data: ApiEvent[] = await response.json()
    return data.map((event) => mapApiEventToEvent(event, photographerName))
  } catch (error) {
    console.error("Error fetching photographer events:", error)
    throw error
  }
}

/**
 * Busca o perfil público do fotógrafo pelo nick (slug): registraae.com/fotografo
 */
export async function getPhotographerBySlug(slug: string): Promise<PhotographerProfile | null> {
  try {
    const response = await fetch(
      `${API_BASE_URL}${API_ENDPOINTS.photographerBySlug(slug)}`,
      {
        method: "GET",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
      }
    )
    if (!response.ok) {
      if (response.status === 404) return null
      throw new Error(`Falha ao buscar fotógrafo: ${response.statusText}`)
    }
    const data = await response.json()
    return { id: data.id, email: data.email, slug: data.slug ?? slug }
  } catch (error) {
    console.error("Error fetching photographer by slug:", error)
    throw error
  }
}

/**
 * Busca os eventos publicados do fotógrafo pelo nick (slug): registraae.com/fotografo
 */
export async function getPhotographerEventsBySlug(
  slug: string,
  photographerName?: string
): Promise<Event[]> {
  try {
    const response = await fetch(
      `${API_BASE_URL}${API_ENDPOINTS.photographerEventsBySlug(slug)}`,
      {
        method: "GET",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
      }
    )
    if (!response.ok) {
      if (response.status === 404) return []
      throw new Error(`Falha ao buscar eventos: ${response.statusText}`)
    }
    const data: ApiEvent[] = await response.json()
    return data.map((event) => mapApiEventToEvent(event, photographerName))
  } catch (error) {
    console.error("Error fetching photographer events by slug:", error)
    throw error
  }
}
