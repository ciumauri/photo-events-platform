/**
 * API para página personalizada do fotógrafo
 */

import { API_BASE_URL, API_ENDPOINTS } from "./config"
import { mapApiAlbumToAlbum } from "./albums"
import type { Album } from "../types"
import type { ApiAlbum } from "./albums"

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
 * Busca os álbuns publicados do fotógrafo (página personalizada)
 */
export async function getPhotographerAlbums(
  photographerId: string,
  photographerName?: string
): Promise<Album[]> {
  try {
    const response = await fetch(
      `${API_BASE_URL}${API_ENDPOINTS.photographerAlbums(photographerId)}`,
      {
        method: "GET",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
      }
    )
    if (!response.ok) {
      if (response.status === 404) return []
      throw new Error(`Falha ao buscar álbuns: ${response.statusText}`)
    }
    const data: ApiAlbum[] = await response.json()
    return data.map((album) => mapApiAlbumToAlbum(album, photographerName))
  } catch (error) {
    console.error("Error fetching photographer albums:", error)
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
 * Busca os álbuns publicados do fotógrafo pelo nick (slug): registraae.com/fotografo
 */
export async function getPhotographerAlbumsBySlug(
  slug: string,
  photographerName?: string
): Promise<Album[]> {
  try {
    const response = await fetch(
      `${API_BASE_URL}${API_ENDPOINTS.photographerAlbumsBySlug(slug)}`,
      {
        method: "GET",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
      }
    )
    if (!response.ok) {
      if (response.status === 404) return []
      throw new Error(`Falha ao buscar álbuns: ${response.statusText}`)
    }
    const data: ApiAlbum[] = await response.json()
    return data.map((album) => mapApiAlbumToAlbum(album, photographerName))
  } catch (error) {
    console.error("Error fetching photographer albums by slug:", error)
    throw error
  }
}

// Aliases para compatibilidade (deprecated)
/** @deprecated Use getPhotographerAlbums instead */
export const getPhotographerEvents = getPhotographerAlbums
/** @deprecated Use getPhotographerAlbumsBySlug instead */
export const getPhotographerEventsBySlug = getPhotographerAlbumsBySlug
