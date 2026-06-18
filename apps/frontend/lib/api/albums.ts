/**
 * API functions para álbuns
 */

import { API_BASE_URL, API_ENDPOINTS } from "./config"
import { coerceBooleanish } from "@/lib/utils"
import { getAccessToken } from "./auth"
import type { Album } from "../types"
import type { PaginatedResult } from "@/lib/pagination"
import { DEFAULT_LIST_PAGE_SIZE } from "@/lib/pagination"
import {
    type AlbumCategoryOption,
    getAlbumCategoryOptionsSync,
    syncAlbumCategoryOptionsCache,
} from "../album-categories"

/** Valores do enum `AlbumCategory` aceitos pela API */
const API_ALBUM_CATEGORY = new Set([
    "CASAMENTO",
    "FORMATURA",
    "FESTA",
    "FESTIVAL",
    "CORPORATIVO",
    "FUTEBOL",
    "CORRIDA",
    "CROSSFIT",
    "ACADEMIA",
])

function pickCategoryFromOptions(
    opts: AlbumCategoryOption[] | null | undefined,
    slug: string,
): string | undefined {
    return opts?.find((c) => c.value === slug)?.category
}

/** GET /api/albums/categories neste ficheiro — não depende do singleton em `album-categories` (evita bundle duplicado com cache vazio). */
async function fetchAlbumCategoryOptionsForApi(): Promise<AlbumCategoryOption[] | null> {
    try {
        const res = await fetch(`${API_BASE_URL}${API_ENDPOINTS.albumCategories}`)
        if (!res.ok) return null
        const data = (await res.json()) as AlbumCategoryOption[]
        if (!Array.isArray(data) || data.length === 0) return null
        syncAlbumCategoryOptionsCache(data)
        return data
    } catch {
        return null
    }
}

/**
 * Converte slug do select ou enum literal para o body da API.
 * Tenta cache; se não achar, busca GET /api/albums/categories aqui e resolve pelo JSON (fonte de verdade).
 */
export async function categoryForApiRequest(category?: string | null): Promise<string> {
    if (category == null || !String(category).trim()) {
        throw new Error("Categoria obrigatória")
    }
    const trimmed = String(category).trim()
    if (trimmed === "OUTRO") {
        throw new Error("Use category_slug do catálogo em vez de OUTRO")
    }
    if (API_ALBUM_CATEGORY.has(trimmed)) return trimmed

    let resolved = pickCategoryFromOptions(getAlbumCategoryOptionsSync(), trimmed)
    if (resolved) return resolved

    const fresh = await fetchAlbumCategoryOptionsForApi()
    resolved = pickCategoryFromOptions(fresh, trimmed)
    if (resolved) return resolved

    throw new Error(`Categoria não reconhecida: ${trimmed}`)
}

/** Capa genérica quando não há fotos (SVG estático em /public). */
export const ALBUM_DEFAULT_COVER_IMAGE = "/album-empty-cover.svg"

/** Garante URL utilizável para a capa: URL remota, path local ou placeholder. */
export function resolveCoverImageUrl(coverImage: string | null | undefined): string {
    const raw = coverImage?.trim()
    if (!raw) return ALBUM_DEFAULT_COVER_IMAGE
    if (raw.startsWith("http://") || raw.startsWith("https://")) return raw
    if (raw.startsWith("/")) return raw
    return ALBUM_DEFAULT_COVER_IMAGE
}

export interface ApiAlbum {
    id: string // UUID como string
    name: string
    date: string
    status: "DRAFT" | "PUBLISHED" | "ARCHIVED"
    photographer_id: string // UUID como string
    photographer_slug?: string | null // nick na URL: registraae.com/fotografo
    photographer_badge_url?: string | null
    location?: string | null
    cover_image?: string | null
    /** Valor do enum na API: CASAMENTO, FESTA, FUTEBOL, … */
    category?: string | null
    /** Slug da opção em GET /api/albums/categories (ex.: mountain-bike). */
    category_slug?: string | null
    price_per_photo?: string | null // Decimal como string
    allow_free_download?: boolean | null
    allow_progressive_discount?: boolean | null
    total_photos?: number // Contagem de fotos do álbum
    allows_subalbums?: boolean | null
    parent_album_id?: string | null
    subalbum_count?: number | null
    visible_in_public_list?: boolean | null
    accepts_enrollments?: boolean | null
    event_id?: string | null
    created_at: string
    access_role?: "owner" | "upload" | null
}

/**
 * Converte álbum da API para o tipo do frontend (exportado para uso na página do fotógrafo)
 */
/**
 * Converte categoria do backend (CASAMENTO, FESTA, FUTEBOL, etc.) para slug do frontend
 */
function backendCategoryToSlug(backendCategory?: string | null): string {
    const raw = backendCategory?.trim()
    if (!raw) return ""
    const u = raw.toUpperCase()
    if (u === "OUTRO") return ""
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
    }
    const mapped = categoryMap[u]
    if (mapped) return mapped
    throw new Error(`Enum de categoria desconhecido: ${backendCategory}`)
}

/** Preço explícito; null/undefined/vazio não viram 0 (evita mostrar download grátis sem o backend concordar). */
export function parseOptionalPricePerPhoto(raw: unknown): number | undefined {
    if (raw === null || raw === undefined) return undefined
    const s = String(raw).trim()
    if (s === "") return undefined
    const n = parseFloat(s)
    return Number.isFinite(n) ? n : undefined
}

export function mapApiAlbumToAlbum(apiAlbum: ApiAlbum, photographerName?: string): Album {
    const group = backendCategoryToSlug(apiAlbum.category)
    const slug = apiAlbum.category_slug?.trim()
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
        photographerBadgeUrl: apiAlbum.photographer_badge_url ?? null,
        totalPhotos: apiAlbum.total_photos || 0,
        ...(() => {
            const p = parseOptionalPricePerPhoto(apiAlbum.price_per_photo)
            return p === undefined ? {} : { pricePerPhoto: p }
        })(),
        categoryGroup: group,
        category: slug || group,
        allowFreeDownload:
            coerceBooleanish(apiAlbum.allow_free_download) || coerceBooleanish(raw.allowFreeDownload),
        allowProgressiveDiscount:
            coerceBooleanish(apiAlbum.allow_progressive_discount) ||
            coerceBooleanish(raw.allowProgressiveDiscount),
        parentAlbumId: apiAlbum.parent_album_id ?? null,
        allowsSubalbums: apiAlbum.allows_subalbums ?? false,
        subalbumCount: apiAlbum.subalbum_count ?? 0,
        visibleInPublicList: apiAlbum.visible_in_public_list ?? false,
        acceptsEnrollments: apiAlbum.accepts_enrollments ?? false,
        eventId: apiAlbum.event_id ?? null,
        accessRole: apiAlbum.access_role ?? null,
    }
}

/**
 * Subálbuns diretos (ordenados por data). Envia token se existir para o dono ver rascunhos.
 */
export async function fetchSubalbumsByAlbumId(albumId: string): Promise<Album[]> {
    const token = getAccessToken()
    const headers: Record<string, string> = { "Content-Type": "application/json" }
    if (token) headers.Authorization = `Bearer ${token}`
    const response = await fetch(`${API_BASE_URL}${API_ENDPOINTS.albumSubalbums(albumId)}`, {
        method: "GET",
        headers,
        cache: "no-store",
    })
    if (!response.ok) {
        throw new Error(`Falha ao carregar pastas: ${response.statusText}`)
    }
    const data: ApiAlbum[] = await response.json()
    return data.map((a) => mapApiAlbumToAlbum(a))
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
 * Busca álbuns públicos com paginação e filtros no servidor.
 */
export type AlbumListQuery = {
    skip?: number
    limit?: number
    search?: string
    location?: string
    dateMonth?: string
    categories?: string[]
}

export interface AlbumListFacets {
    locations: string[]
    dateMonths: string[]
    categorySlugs: string[]
}

function buildAlbumListQuery(query: AlbumListQuery): string {
    const params = new URLSearchParams()
    if (query.skip != null) params.set("skip", String(query.skip))
    if (query.limit != null) params.set("limit", String(query.limit))
    if (query.search?.trim()) params.set("search", query.search.trim())
    if (query.location?.trim()) params.set("location", query.location.trim())
    if (query.dateMonth?.trim()) params.set("date_month", query.dateMonth.trim())
    if (query.categories?.length) {
        for (const category of query.categories) {
            if (category.trim()) params.append("categories", category.trim())
        }
    }
    const qs = params.toString()
    return qs ? `?${qs}` : ""
}

export async function fetchAlbumFacets(): Promise<AlbumListFacets> {
    const response = await fetch(`${API_BASE_URL}${API_ENDPOINTS.albumFacets}`, {
        method: "GET",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
    })
    if (!response.ok) {
        throw new Error(`Failed to fetch album facets: ${response.statusText}`)
    }
    const data = await response.json()
    return {
        locations: data.locations ?? [],
        dateMonths: data.date_months ?? [],
        categorySlugs: data.category_slugs ?? [],
    }
}

export async function fetchAlbumsPage(
    query: AlbumListQuery = {},
): Promise<PaginatedResult<Album>> {
    const qs = buildAlbumListQuery({
        limit: DEFAULT_LIST_PAGE_SIZE,
        ...query,
    })
    const response = await fetch(`${API_BASE_URL}${API_ENDPOINTS.albums}${qs}`, {
        method: "GET",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
    })

    if (!response.ok) {
        throw new Error(`Failed to fetch albums: ${response.statusText}`)
    }

    const data = await response.json()
    const apiAlbums: ApiAlbum[] = Array.isArray(data) ? data : (data.items ?? [])
    const albums = apiAlbums
        .filter((album) => album.status === "PUBLISHED" && Boolean(album.visible_in_public_list))
        .map((album) => mapApiAlbumToAlbum(album))

    return {
        items: albums,
        total: Array.isArray(data) ? albums.length : (data.total ?? albums.length),
        skip: Array.isArray(data) ? 0 : (data.skip ?? 0),
        limit: Array.isArray(data) ? albums.length : (data.limit ?? DEFAULT_LIST_PAGE_SIZE),
    }
}

/**
 * Busca todos os álbuns (primeira página ampliada — prefira fetchAlbumsPage).
 */
export async function fetchAlbums(): Promise<Album[]> {
    const page = await fetchAlbumsPage({ limit: 100 })
    return page.items
}

/**
 * Busca um álbum por ID
 */
export async function fetchAlbumById(id: string): Promise<Album | null> {
    try {
        const token = getAccessToken()
        const headers: Record<string, string> = { "Content-Type": "application/json" }
        if (token) headers.Authorization = `Bearer ${token}`

        const response = await fetch(`${API_BASE_URL}${API_ENDPOINTS.album(id)}`, {
            method: "GET",
            headers,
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

export interface CreateAlbumData {
    name: string
    date: string // ISO date string
    location?: string
    /** Slug de GET /api/albums/categories (preferencial). */
    category_slug?: string
    /** Legado: slug ou enum; usado se `category_slug` estiver vazio. */
    category?: string
    price_per_photo?: number
    allow_free_download?: boolean
    allow_progressive_discount?: boolean
    status?: "DRAFT" | "PUBLISHED" | "ARCHIVED"
    /** Álbum raiz com pastas por data/sessão */
    allows_subalbums?: boolean
    /** UUID do álbum pai (pasta interna) */
    parent_album_id?: string
    visible_in_public_list?: boolean
    accepts_enrollments?: boolean
}

export interface UpdateAlbumData {
    name?: string
    date?: string // ISO date string
    location?: string
    category_slug?: string
    category?: string
    price_per_photo?: number
    allow_free_download?: boolean
    allow_progressive_discount?: boolean
    status?: "DRAFT" | "PUBLISHED" | "ARCHIVED"
    allows_subalbums?: boolean
    visible_in_public_list?: boolean
    accepts_enrollments?: boolean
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
        const { category, category_slug, ...rest } = albumData
        const slug = category_slug?.trim() || ""
        const mappedAlbumData: Record<string, unknown> = { ...rest }
        const isFolder = Boolean(rest.parent_album_id)
        if (!isFolder) {
            if (slug) {
                mappedAlbumData.category_slug = slug
            } else {
                mappedAlbumData.category = await categoryForApiRequest(category)
            }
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
        const { category, category_slug, ...rest } = albumData
        const slug = category_slug?.trim() || ""
        const hasSlug = Boolean(slug)
        const hasCategory =
            category !== undefined && category !== null && String(category).trim() !== ""

        const mappedAlbumData: Record<string, unknown> = {
            ...rest,
            price_per_photo:
                typeof albumData.price_per_photo === "number"
                    ? albumData.price_per_photo.toFixed(2)
                    : albumData.price_per_photo,
            allow_free_download: albumData.allow_free_download ?? false,
            allow_progressive_discount: albumData.allow_progressive_discount ?? false,
        }
        if (hasSlug) {
            mappedAlbumData.category_slug = slug
        } else if (hasCategory) {
            mappedAlbumData.category = await categoryForApiRequest(category)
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
