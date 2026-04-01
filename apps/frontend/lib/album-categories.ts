import { API_BASE_URL, API_ENDPOINTS } from "./api/config"

/** Resposta de GET /api/albums/categories (alinhado ao schema do backend). */
export type AlbumCategoryOption = {
    value: string
    label: string
    /** Valor do enum `AlbumCategory` na API (`CASAMENTO`, `FESTA`, …). */
    category: string
}

let optionsCache: AlbumCategoryOption[] | null = null

/** Testes ou SSR: limpar cache entre casos. */
export function resetAlbumCategoryOptionsCache(): void {
    optionsCache = null
}

/** Testes: injetar opções sem fetch. */
export function setAlbumCategoryOptionsCacheForTests(data: AlbumCategoryOption[]): void {
    optionsCache = data
}

/** Sincroniza o cache após GET /api/albums/categories feito em outro módulo (ex. `lib/api/albums`). */
export function syncAlbumCategoryOptionsCache(data: AlbumCategoryOption[]): void {
    if (Array.isArray(data) && data.length > 0) {
        optionsCache = data
    }
}

export function getAlbumCategoryOptionsSync(): AlbumCategoryOption[] | null {
    return optionsCache
}

/**
 * Carrega e guarda em memória as categorias definidas no backend.
 * Idempotente após o primeiro sucesso na sessão.
 */
export async function fetchAlbumCategoryOptions(): Promise<AlbumCategoryOption[]> {
    if (optionsCache?.length) return optionsCache
    const url = `${API_BASE_URL}${API_ENDPOINTS.albumCategories}`
    const res = await fetch(url)
    if (!res.ok) {
        throw new Error(`Falha ao carregar categorias de álbum (${res.status})`)
    }
    const data = (await res.json()) as AlbumCategoryOption[]
    if (!Array.isArray(data)) {
        throw new Error("Resposta inválida: categorias de álbum")
    }
    optionsCache = data
    return optionsCache
}

/**
 * Slug do select → enum da API. Depende do cache preenchido por `fetchAlbumCategoryOptions`.
 */
export function getBackendCategoryForSlug(slug: string | undefined | null): string | undefined {
    if (!slug?.trim()) return undefined
    const s = slug.trim()
    return optionsCache?.find((c) => c.value === s)?.category
}

/** Rótulos para slugs agregados (enum → chip) quando o cache ainda não carregou. */
const AGGREGATE_SLUG_LABELS: Record<string, string> = {
    casamento: "Casamento",
    formatura: "Formatura",
    festas: "Festas",
    festival: "Festivais",
    corporativo: "Corporativo",
    futebol: "Futebol",
    corrida: "Corrida",
    crossfit: "Crossfit",
    academia: "Academia",
}

/** Chips da home — valores são slugs que existem na API ou filtros agregados. */
export const MAIN_HOME_CATEGORIES: { value: string; label: string }[] = [
    { value: "all", label: "Todos" },
    { value: "festas", label: "Festas" },
    { value: "festival", label: "Festivais" },
    { value: "corrida", label: "Corrida" },
    { value: "crossfit", label: "Crossfit" },
    { value: "academia", label: "Academia" },
    { value: "futebol", label: "Futebol" },
]

/**
 * Rótulo amigável para o slug guardado no modelo de álbum do front.
 */
export function getCategoryLabel(categoryValue: string) {
    if (!categoryValue) return ""
    if (categoryValue === "all") return "Todos"
    const fromApi = optionsCache?.find((c) => c.value === categoryValue)?.label
    if (fromApi) return fromApi
    return AGGREGATE_SLUG_LABELS[categoryValue] ?? categoryValue
}
