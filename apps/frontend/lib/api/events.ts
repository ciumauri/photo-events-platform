/**
 * API functions para eventos
 */

import { API_BASE_URL, API_ENDPOINTS } from "./config"
import { getAccessToken } from "./auth"
import type { Event } from "../types"

export interface ApiEvent {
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
    total_photos?: number // Contagem de fotos do evento
    created_at: string
}

/**
 * Converte evento da API para o tipo do frontend (exportado para uso na página do fotógrafo)
 */
export function mapApiEventToEvent(apiEvent: ApiEvent, photographerName?: string): Event {
    return {
        id: apiEvent.id,
        name: apiEvent.name,
        date: new Date(apiEvent.date),
        location: apiEvent.location || "Local não informado",
        coverImage: apiEvent.cover_image || `https://images.unsplash.com/photo-1519741497674-611481863552?w=800&q=80`,
        photographerId: apiEvent.photographer_id,
        photographerName: photographerName || apiEvent.photographer_slug || "Fotógrafo",
        photographerSlug: apiEvent.photographer_slug ?? "fotografo",
        totalPhotos: apiEvent.total_photos || 0,
        pricePerPhoto: apiEvent.price_per_photo ? parseFloat(apiEvent.price_per_photo) : 0,
        category: (apiEvent.category || "outro") as Event["category"],
        allowFreeDownload: apiEvent.allow_free_download ?? false,
        allowProgressiveDiscount: apiEvent.allow_progressive_discount ?? false,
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

            // Tentar obter detalhes do erro do backend
            let errorMessage = response.statusText
            try {
                const errorData = await response.json()
                errorMessage = errorData.detail || errorData.message || errorMessage
            } catch {
                // Se não conseguir parsear JSON, usar statusText
            }

            throw new Error(`Failed to fetch event: ${errorMessage}`)
        }

        const data: ApiEvent = await response.json()
        return mapApiEventToEvent(data)
    } catch (error) {
        console.error("Error fetching event:", error)
        throw error
    }
}

export interface CreateEventData {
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

export interface UpdateEventData {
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
 * Cria um novo evento (apenas para fotógrafos)
 */
export async function createEvent(eventData: CreateEventData): Promise<Event> {
    const token = getAccessToken()
    if (!token) {
        throw new Error("Usuário não autenticado")
    }

    try {
        const response = await fetch(`${API_BASE_URL}${API_ENDPOINTS.events}`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify(eventData),
        })

        if (!response.ok) {
            let errorMessage = response.statusText
            try {
                const errorData = await response.json()
                errorMessage = errorData.detail || errorData.message || errorMessage
            } catch {
                // Se não conseguir parsear JSON, usar statusText
            }
            throw new Error(`Failed to create event: ${errorMessage}`)
        }

        const data: ApiEvent = await response.json()
        return mapApiEventToEvent(data)
    } catch (error) {
        console.error("Error creating event:", error)
        throw error
    }
}

/**
 * Atualiza um evento existente (apenas para fotógrafos)
 */
export async function updateEvent(eventId: string, eventData: UpdateEventData): Promise<Event> {
    const token = getAccessToken()
    if (!token) {
        throw new Error("Usuário não autenticado")
    }

    try {
        const response = await fetch(`${API_BASE_URL}${API_ENDPOINTS.event(eventId)}`, {
            method: "PUT",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
                ...eventData,
                price_per_photo: eventData.price_per_photo?.toFixed(2),
                allow_free_download: eventData.allow_free_download ?? false,
                allow_progressive_discount: eventData.allow_progressive_discount ?? false,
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
            throw new Error(`Failed to update event: ${errorMessage}`)
        }

        const data: ApiEvent = await response.json()
        return mapApiEventToEvent(data)
    } catch (error) {
        console.error("Error updating event:", error)
        throw error
    }
}
