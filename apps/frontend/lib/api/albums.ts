/**
 * API functions para álbuns
 */

import { API_BASE_URL, API_ENDPOINTS } from "./config"
import { getAccessToken } from "./auth"
import type { Album } from "../types"

export interface ApiAlbum {
    id: string // UUID como string
    name: string
    date: string
    status: "DRAFT" | "PUBLISHED" | "ARCHIVED"
    photographer_id: string // UUID como string
    photographer_slug?: string | null // nick na URL: registraae.com/fotografo
    location?: string | null
    cover_image?: string | null
    category?: "casamento" | "formatura" | "festa" | "corporativo" | "outro" | null
    price_per_photo?: string | null // Decimal como string
    allow_free_download?: boolean | null
    allow_progressive_discount?: boolean | null
    total_photos?: number // Contagem de fotos do álbum
    created_at: string
}

/**
 * Converte álbum da API para o tipo do frontend (exportado para uso na página do fotógrafo)
 */
export function mapApiAlbumToAlbum(apiAlbum: ApiAlbum, photographerName?: string): Album {
    return {
        id: apiAlbum.id,
        name: apiAlbum.name,
        date: new Date(apiAlbum.date),
        location: apiAlbum.location || "Local não informado",
        coverImage: apiAlbum.cover_image || `https://images.unsplash.com/photo-1519741497674-611481863552?w=800&q=80`,
        photographerId: apiAlbum.photographer_id,
        photographerName: photographerName || apiAlbum.photographer_slug || "Fotógrafo",
        photographerSlug: apiAlbum.photographer_slug ?? "fotografo",
        totalPhotos: apiAlbum.total_photos || 0,
        pricePerPhoto: apiAlbum.price_per_photo ? parseFloat(apiAlbum.price_per_photo) : 0,
        category: (apiAlbum.category || "outro") as Album["category"],
        allowFreeDownload: apiAlbum.allow_free_download ?? false,
        allowProgressiveDiscount: apiAlbum.allow_progressive_discount ?? false,
    }
}

/**
 * Busca todos os álbuns
 */
export async function fetchAlbums(): Promise<Album[]> {
    try {
        const response = await fetch(`${API_BASE_URL}${API_ENDPOINTS.albums}`, {
            method: "GET",
            headers: {
                "Content-Type": "application/json",
            },
            cache: "no-store",
        })

        if (!response.ok) {
            throw new Error(`Failed to fetch albums: ${response.statusText}`)
        }

        const data: ApiAlbum[] = await response.json()

        // Filtrar apenas álbuns publicados
        const publishedAlbums = data.filter((album) => album.status === "PUBLISHED")

        return publishedAlbums.map((album) => mapApiAlbumToAlbum(album))
    } catch (error) {
        console.error("Error fetching albums:", error)
        throw error
    }
}

/**
 * Busca um álbum por ID
 */
export async function fetchAlbumById(id: string): Promise<Album | null> {
    try {
        const response = await fetch(`${API_BASE_URL}${API_ENDPOINTS.album(id)}`, {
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

            // Tentar obter detalhes do erro do backend
            let errorMessage = response.statusText
            try {
                const errorData = await response.json()
                errorMessage = errorData.detail || errorData.message || errorMessage
            } catch {
                // Se não conseguir parsear JSON, usar statusText
            }

            throw new Error(`Failed to fetch album: ${errorMessage}`)
        }

        const data: ApiAlbum = await response.json()
        return mapApiAlbumToAlbum(data)
    } catch (error) {
        console.error("Error fetching album:", error)
        throw error
    }
}

export interface CreateAlbumData {
    name: string
    date: string // ISO date string
    location?: string
    cover_image?: string
    category?: string
    price_per_photo?: number
    allow_free_download?: boolean
    allow_progressive_discount?: boolean
    status?: "DRAFT" | "PUBLISHED" | "ARCHIVED"
}

export interface UpdateAlbumData {
    name?: string
    date?: string // ISO date string
    location?: string
    cover_image?: string
    category?: string
    price_per_photo?: number
    allow_free_download?: boolean
    allow_progressive_discount?: boolean
    status?: "DRAFT" | "PUBLISHED" | "ARCHIVED"
}

/**
 * Cria um novo álbum (apenas para fotógrafos)
 */
export async function createAlbum(albumData: CreateAlbumData): Promise<Album> {
    const token = getAccessToken()
    if (!token) {
        throw new Error("Usuário não autenticado")
    }

    try {
        const response = await fetch(`${API_BASE_URL}${API_ENDPOINTS.albums}`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify(albumData),
        })

        if (!response.ok) {
            let errorMessage = response.statusText
            try {
                const errorData = await response.json()
                errorMessage = errorData.detail || errorData.message || errorMessage
            } catch {
                // Se não conseguir parsear JSON, usar statusText
            }
            throw new Error(`Failed to create album: ${errorMessage}`)
        }

        const data: ApiAlbum = await response.json()
        return mapApiAlbumToAlbum(data)
    } catch (error) {
        console.error("Error creating album:", error)
        throw error
    }
}

/**
 * Atualiza um álbum existente (apenas para fotógrafos)
 */
export async function updateAlbum(albumId: string, albumData: UpdateAlbumData): Promise<Album> {
    const token = getAccessToken()
    if (!token) {
        throw new Error("Usuário não autenticado")
    }

    try {
        const response = await fetch(`${API_BASE_URL}${API_ENDPOINTS.album(albumId)}`, {
            method: "PUT",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
                ...albumData,
                price_per_photo: albumData.price_per_photo?.toFixed(2),
                allow_free_download: albumData.allow_free_download ?? false,
                allow_progressive_discount: albumData.allow_progressive_discount ?? false,
            }),
        })

        if (!response.ok) {
            let errorMessage = response.statusText
            try {
                const errorData = await response.json()
                errorMessage = errorData.detail || errorData.message || errorMessage
            } catch {
                // Se não conseguir parsear JSON, usar statusText
            }
            throw new Error(`Failed to update album: ${errorMessage}`)
        }

        const data: ApiAlbum = await response.json()
        return mapApiAlbumToAlbum(data)
    } catch (error) {
        console.error("Error updating album:", error)
        throw error
    }
}

// Aliases para compatibilidade (deprecated - usar fetchAlbums, fetchAlbumById, etc.)
/** @deprecated Use fetchAlbums instead */
export const fetchEvents = fetchAlbums
/** @deprecated Use fetchAlbumById instead */
export const fetchEventById = fetchAlbumById
/** @deprecated Use createAlbum instead */
export const createEvent = createAlbum
/** @deprecated Use updateAlbum instead */
export const updateEvent = updateAlbum
/** @deprecated Use ApiAlbum instead */
export type ApiEvent = ApiAlbum
/** @deprecated Use mapApiAlbumToAlbum instead */
export const mapApiEventToEvent = mapApiAlbumToAlbum
/** @deprecated Use CreateAlbumData instead */
export type CreateEventData = CreateAlbumData
/** @deprecated Use UpdateAlbumData instead */
export type UpdateEventData = UpdateAlbumData
