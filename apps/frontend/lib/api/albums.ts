/**
 * API functions para álbuns
 */

import { API_BASE_URL, API_ENDPOINTS } from "./config"
import { coerceBooleanish } from "@/lib/utils"
import { getAccessToken } from "./auth"
import type { Album } from "../types"

const DEFAULT_COVER_IMAGE = `https://images.unsplash.com/photo-1519741497674-611481863552?w=800&q=80`

/** Garante URL utilizável para a capa. Em produção a API não serve arquivos do S3; path relativo → imagem padrão. */
function resolveCoverImageUrl(coverImage: string | null | undefined): string {
    const raw = coverImage?.trim()
    if (!raw) return DEFAULT_COVER_IMAGE
    if (raw.startsWith("http://") || raw.startsWith("https://")) return raw
    return DEFAULT_COVER_IMAGE
}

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
/**
 * Converte categoria do backend (CASAMENTO, FESTA, FUTEBOL, etc.) para slug do frontend
 */
function backendCategoryToSlug(backendCategory?: string | null): string {
    if (!backendCategory) return "outros"
    const u = backendCategory.toUpperCase()
    const categoryMap: Record<string, string> = {
        CASAMENTO: "casamento",
        FORMATURA: "formatura",
        FESTA: "festas",
        FESTIVAL: "festival",
        CORPORATIVO: "corporativo",
        FUTEBOL: "futebol",
        CORRIDA: "corrida",
        CROSSFIT: "crossfit",
        ACADEMIA: "academia",
        OUTRO: "outros",
    }
    return categoryMap[u] ?? "outros"
}

export function mapApiAlbumToAlbum(apiAlbum: ApiAlbum, photographerName?: string): Album {
    const raw = apiAlbum as ApiAlbum & { allowFreeDownload?: unknown; allowProgressiveDiscount?: unknown }
    return {
        id: apiAlbum.id,
        name: apiAlbum.name,
        date: new Date(apiAlbum.date),
        location: apiAlbum.location || "Local não informado",
        coverImage: resolveCoverImageUrl(apiAlbum.cover_image),
        photographerId: apiAlbum.photographer_id,
        photographerName: photographerName || apiAlbum.photographer_slug || "Fotógrafo",
        photographerSlug: apiAlbum.photographer_slug ?? "fotografo",
        totalPhotos: apiAlbum.total_photos || 0,
        pricePerPhoto: apiAlbum.price_per_photo ? parseFloat(apiAlbum.price_per_photo) : 0,
        // Converter categoria do backend para slug do frontend
        category: backendCategoryToSlug(apiAlbum.category),
        allowFreeDownload:
            coerceBooleanish(apiAlbum.allow_free_download) || coerceBooleanish(raw.allowFreeDownload),
        allowProgressiveDiscount:
            coerceBooleanish(apiAlbum.allow_progressive_discount) ||
            coerceBooleanish(raw.allowProgressiveDiscount),
    }
}

/**
 * Busca apenas os álbuns do fotógrafo logado (qualquer status). Para dashboard.
 */
export async function fetchMyAlbums(): Promise<Album[]> {
    const token = getAccessToken()
    if (!token) {
        throw new Error("Usuário não autenticado")
    }
    const response = await fetch(`${API_BASE_URL}${API_ENDPOINTS.albumsMine}`, {
        method: "GET",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
        },
        cache: "no-store",
    })
    if (!response.ok) {
        throw new Error(`Falha ao carregar álbuns: ${response.statusText}`)
    }
    const data: ApiAlbum[] = await response.json()
    return data.map((album) => mapApiAlbumToAlbum(album))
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
                // Garantir que errorMessage seja sempre uma string
                if (errorData.detail) {
                    errorMessage = typeof errorData.detail === 'string' 
                        ? errorData.detail 
                        : JSON.stringify(errorData.detail)
                } else if (errorData.message) {
                    errorMessage = typeof errorData.message === 'string'
                        ? errorData.message
                        : JSON.stringify(errorData.message)
                }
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

/**
 * Mapeia categoria do frontend (slug) para categoria do backend (enum).
 * Backend: CASAMENTO, FORMATURA, FESTA, FESTIVAL, CORPORATIVO, FUTEBOL, CORRIDA, CROSSFIT, ACADEMIA, OUTRO
 */
function mapCategoryToBackend(category?: string): string | undefined {
    if (!category) return undefined
    const normalized = category.toLowerCase().trim()

    // Correspondência exata para slugs usados nos chips e no formulário
    const slugToBackend: Record<string, string> = {
        casamento: "CASAMENTO",
        formatura: "FORMATURA",
        festas: "FESTA",
        festival: "FESTIVAL",
        corporativo: "CORPORATIVO",
        futebol: "FUTEBOL",
        corrida: "CORRIDA",
        crossfit: "CROSSFIT",
        academia: "ACADEMIA",
        outros: "OUTRO",
    }
    if (slugToBackend[normalized]) return slugToBackend[normalized]

    // Fallback por prefixo para outras opções do ALBUM_CATEGORIES
    if (normalized.includes("casamento") || normalized.includes("batismo") || normalized.includes("eucaristia"))
        return "CASAMENTO"
    if (normalized.includes("formatura") || normalized.includes("ensaios") || normalized.includes("escolar"))
        return "FORMATURA"
    if (
        normalized.includes("festa") ||
        normalized.includes("show") ||
        normalized.includes("concerto") ||
        normalized.includes("carnaval") ||
        normalized.includes("desfile")
    )
        return "FESTA"
    if (normalized.includes("corporativo") || normalized.includes("congresso") || normalized.includes("workshop") || normalized.includes("feiras") || normalized.includes("produtos"))
        return "CORPORATIVO"
    if (normalized.includes("futebol") || normalized.includes("futsal") || normalized.includes("society"))
        return "FUTEBOL"
    if (normalized.includes("corrida") || normalized.includes("atletismo"))
        return "CORRIDA"
    if (normalized.includes("crossfit"))
        return "CROSSFIT"
    if (normalized.includes("academia") || normalized.includes("musculação") || normalized.includes("treino"))
        return "ACADEMIA"
    if (normalized.includes("festival"))
        return "FESTIVAL"

    return "OUTRO"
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
        // Mapear categoria para formato esperado pelo backend
        const mappedAlbumData = {
            ...albumData,
            category: mapCategoryToBackend(albumData.category),
        }
        
        const response = await fetch(`${API_BASE_URL}${API_ENDPOINTS.albums}`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify(mappedAlbumData),
        })

        if (!response.ok) {
            let errorMessage = response.statusText
            try {
                const errorData = await response.json()
                // Garantir que errorMessage seja sempre uma string
                if (errorData.detail) {
                    errorMessage = typeof errorData.detail === 'string' 
                        ? errorData.detail 
                        : JSON.stringify(errorData.detail)
                } else if (errorData.message) {
                    errorMessage = typeof errorData.message === 'string'
                        ? errorData.message
                        : JSON.stringify(errorData.message)
                }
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
        // Mapear categoria para formato esperado pelo backend
        const mappedAlbumData = {
            ...albumData,
            category: albumData.category ? mapCategoryToBackend(albumData.category) : undefined,
            price_per_photo: albumData.price_per_photo?.toFixed(2),
            allow_free_download: albumData.allow_free_download ?? false,
            allow_progressive_discount: albumData.allow_progressive_discount ?? false,
        }
        
        const response = await fetch(`${API_BASE_URL}${API_ENDPOINTS.album(albumId)}`, {
            method: "PUT",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify(mappedAlbumData),
        })

        if (!response.ok) {
            let errorMessage = response.statusText
            try {
                const errorData = await response.json()
                // Garantir que errorMessage seja sempre uma string
                if (errorData.detail) {
                    errorMessage = typeof errorData.detail === 'string' 
                        ? errorData.detail 
                        : JSON.stringify(errorData.detail)
                } else if (errorData.message) {
                    errorMessage = typeof errorData.message === 'string'
                        ? errorData.message
                        : JSON.stringify(errorData.message)
                }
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

/**
 * Exclui um álbum (exclusão lógica; apenas o fotógrafo dono).
 */
export async function deleteAlbum(albumId: string): Promise<void> {
    const token = getAccessToken()
    if (!token) {
        throw new Error("Usuário não autenticado")
    }

    const response = await fetch(`${API_BASE_URL}${API_ENDPOINTS.album(albumId)}`, {
        method: "DELETE",
        headers: {
            Authorization: `Bearer ${token}`,
        },
    })

    if (!response.ok) {
        let errorMessage = response.statusText
        try {
            const errorData = await response.json()
            if (errorData.detail) {
                errorMessage = typeof errorData.detail === "string"
                    ? errorData.detail
                    : JSON.stringify(errorData.detail)
            }
        } catch {
            // ignore
        }
        throw new Error(`Falha ao excluir álbum: ${errorMessage}`)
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
