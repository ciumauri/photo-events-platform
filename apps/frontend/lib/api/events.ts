/**
 * API de eventos (Evento → Álbum → Pasta)
 * Ex.: São João 2026 → São Gonçalo → dia 1
 */

import { API_BASE_URL } from "./config"
import { getAccessToken } from "./auth"
import { coerceBooleanish } from "@/lib/utils"
import { mapApiAlbumToAlbum, type ApiAlbum } from "./albums"
import { parseApiError } from "./parse-api-error"
import { resolveCoverImageUrl } from "./albums"
import type { PaginatedResult } from "@/lib/pagination"
import { DEFAULT_LIST_PAGE_SIZE } from "@/lib/pagination"

export type EventStatus = "DRAFT" | "PUBLISHED" | "ARCHIVED"

export interface ApiEvent {
  id: string
  organizer_id: string
  organizer_slug?: string | null
  organizer_name?: string | null
  name: string
  description?: string | null
  start_date: string
  end_date?: string | null
  status: EventStatus
  location?: string | null
  cover_image?: string | null
  category?: string | null
  category_slug?: string | null
  price_per_photo?: string | number | null
  price_per_photo_max?: string | number | null
  allow_free_download?: boolean
  allow_progressive_discount?: boolean
  accepts_enrollments?: boolean
  visible_in_public_list?: boolean
  created_at: string
  album_count?: number
}

export interface Event {
  id: string
  organizerId: string
  organizerSlug: string
  organizerName: string
  name: string
  description: string
  startDate: Date
  endDate?: Date | null
  status: EventStatus
  location: string
  coverImage: string
  category: string
  categorySlug: string
  pricePerPhoto?: number
  pricePerPhotoMax?: number
  allowFreeDownload: boolean
  allowProgressiveDiscount: boolean
  acceptsEnrollments: boolean
  visibleInPublicList: boolean
  createdAt: Date
  albumCount: number
}

export interface EventCreatePayload {
  name: string
  description?: string
  start_date: string
  end_date?: string
  status?: EventStatus
  location?: string
  accepts_enrollments?: boolean
  visible_in_public_list?: boolean
}

export type EventUpdatePayload = Partial<EventCreatePayload>

export interface EventAlbumCreatePayload {
  name: string
  date: string
  location?: string
  category_slug?: string
  price_per_photo?: number
  allow_free_download?: boolean
  allow_progressive_discount?: boolean
  allows_subalbums?: boolean
  visible_in_public_list?: boolean
  status?: EventStatus
}

export interface EventFolderCreatePayload {
  name: string
  date: string
}

export type EventListQuery = {
  skip?: number
  limit?: number
  search?: string
  location?: string
  dateMonth?: string
  category?: string
}

export interface ListFacets {
  locations: string[]
  dateMonths: string[]
  categorySlugs: string[]
}

function mapFacetsResponse(data: {
  locations?: string[]
  date_months?: string[]
  category_slugs?: string[]
}): ListFacets {
  return {
    locations: data.locations ?? [],
    dateMonths: data.date_months ?? [],
    categorySlugs: data.category_slugs ?? [],
  }
}

function buildEventListQuery(query: EventListQuery): string {
  const params = new URLSearchParams()
  if (query.skip != null) params.set("skip", String(query.skip))
  if (query.limit != null) params.set("limit", String(query.limit))
  if (query.search?.trim()) params.set("search", query.search.trim())
  if (query.location?.trim()) params.set("location", query.location.trim())
  if (query.dateMonth?.trim()) params.set("date_month", query.dateMonth.trim())
  if (query.category?.trim()) params.set("category", query.category.trim())
  const qs = params.toString()
  return qs ? `?${qs}` : ""
}

function authHeaders(): Record<string, string> {
  const token = getAccessToken()
  if (!token) throw new Error("Usuário não autenticado")
  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  }
}

function optionalAuthHeaders(): Record<string, string> {
  const token = getAccessToken()
  const headers: Record<string, string> = { "Content-Type": "application/json" }
  if (token) headers.Authorization = `Bearer ${token}`
  return headers
}

export function mapApiEventToEvent(api: ApiEvent): Event {
  return {
    id: api.id,
    organizerId: api.organizer_id,
    organizerSlug: api.organizer_slug ?? "",
    organizerName: api.organizer_name ?? "",
    name: api.name,
    description: api.description ?? "",
    startDate: new Date(api.start_date),
    endDate: api.end_date ? new Date(api.end_date) : null,
    status: api.status,
    location: api.location ?? "",
    coverImage: resolveCoverImageUrl(api.cover_image),
    category: api.category ?? "",
    categorySlug: api.category_slug ?? "",
    pricePerPhoto:
      api.price_per_photo != null ? Number(api.price_per_photo) : undefined,
    pricePerPhotoMax:
      api.price_per_photo_max != null ? Number(api.price_per_photo_max) : undefined,
    allowFreeDownload: coerceBooleanish(api.allow_free_download),
    allowProgressiveDiscount: coerceBooleanish(api.allow_progressive_discount),
    acceptsEnrollments: coerceBooleanish(api.accepts_enrollments),
    visibleInPublicList: coerceBooleanish(api.visible_in_public_list),
    createdAt: new Date(api.created_at),
    albumCount: api.album_count ?? 0,
  }
}

export async function fetchMyEvents(): Promise<Event[]> {
  const response = await fetch(`${API_BASE_URL}/api/events/mine`, {
    headers: authHeaders(),
    cache: "no-store",
  })
  if (!response.ok) {
    throw new Error(await parseApiError(response, "Falha ao carregar eventos"))
  }
  const data: ApiEvent[] = await response.json()
  return data.map(mapApiEventToEvent)
}

export async function fetchAvailableEventFacets(): Promise<ListFacets> {
  const response = await fetch(`${API_BASE_URL}/api/events/available/facets`, {
    cache: "no-store",
  })
  if (!response.ok) {
    throw new Error(await parseApiError(response, "Falha ao carregar filtros de eventos"))
  }
  const data = await response.json()
  return mapFacetsResponse(data)
}

export async function fetchAvailableEventsPage(
  query: EventListQuery = {},
): Promise<PaginatedResult<Event>> {
  const qs = buildEventListQuery({
    limit: DEFAULT_LIST_PAGE_SIZE,
    ...query,
  })
  const response = await fetch(`${API_BASE_URL}/api/events/available${qs}`, {
    headers: optionalAuthHeaders(),
    cache: "no-store",
  })
  if (!response.ok) {
    throw new Error(await parseApiError(response, "Falha ao carregar eventos"))
  }
  const data = await response.json()
  const items: ApiEvent[] = Array.isArray(data) ? data : (data.items ?? [])
  return {
    items: items.map(mapApiEventToEvent),
    total: Array.isArray(data) ? items.length : (data.total ?? items.length),
    skip: Array.isArray(data) ? 0 : (data.skip ?? 0),
    limit: Array.isArray(data) ? items.length : (data.limit ?? DEFAULT_LIST_PAGE_SIZE),
  }
}

export async function fetchAvailableEventsFromApi(): Promise<Event[]> {
  const page = await fetchAvailableEventsPage({ limit: 100 })
  return page.items
}

export async function fetchEvent(eventId: string): Promise<Event> {
  const response = await fetch(`${API_BASE_URL}/api/events/${eventId}`, {
    cache: "no-store",
  })
  if (!response.ok) {
    throw new Error(await parseApiError(response, "Evento não encontrado"))
  }
  const data: ApiEvent = await response.json()
  return mapApiEventToEvent(data)
}

export async function createEvent(payload: EventCreatePayload): Promise<Event> {
  const response = await fetch(`${API_BASE_URL}/api/events/`, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify(payload),
  })
  if (!response.ok) {
    throw new Error(await parseApiError(response, "Falha ao criar evento"))
  }
  const data: ApiEvent = await response.json()
  return mapApiEventToEvent(data)
}

export async function updateEvent(eventId: string, payload: EventUpdatePayload): Promise<Event> {
  const response = await fetch(`${API_BASE_URL}/api/events/${eventId}`, {
    method: "PATCH",
    headers: authHeaders(),
    body: JSON.stringify(payload),
  })
  if (!response.ok) {
    throw new Error(await parseApiError(response, "Falha ao atualizar evento"))
  }
  const data: ApiEvent = await response.json()
  return mapApiEventToEvent(data)
}

export async function deleteEvent(eventId: string): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/api/events/${eventId}`, {
    method: "DELETE",
    headers: authHeaders(),
  })
  if (!response.ok) {
    throw new Error(await parseApiError(response, "Falha ao excluir evento"))
  }
}

export async function uploadEventCoverImage(eventId: string, file: File): Promise<Event> {
  const token = getAccessToken()
  if (!token) throw new Error("Usuário não autenticado")

  const form = new FormData()
  form.append("file", file)

  const response = await fetch(`${API_BASE_URL}/api/events/${eventId}/cover-image`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body: form,
  })

  if (!response.ok) {
    throw new Error(await parseApiError(response, "Erro ao enviar capa do evento"))
  }

  const data: ApiEvent = await response.json()
  return mapApiEventToEvent(data)
}

export async function deleteEventCoverImage(eventId: string): Promise<Event> {
  const token = getAccessToken()
  if (!token) throw new Error("Usuário não autenticado")

  const response = await fetch(`${API_BASE_URL}/api/events/${eventId}/cover-image`, {
    method: "DELETE",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  })

  if (!response.ok) {
    throw new Error(await parseApiError(response, "Erro ao remover capa do evento"))
  }

  const data: ApiEvent = await response.json()
  return mapApiEventToEvent(data)
}

export function eventStatusLabel(status: EventStatus): string {
  switch (status) {
    case "DRAFT":
      return "Rascunho"
    case "PUBLISHED":
      return "Publicado"
    case "ARCHIVED":
      return "Arquivado"
    default:
      return status
  }
}

export async function createEventAlbum(
  eventId: string,
  payload: EventAlbumCreatePayload,
): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/api/events/${eventId}/albums`, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify(payload),
  })
  if (!response.ok) {
    throw new Error(await parseApiError(response, "Falha ao criar álbum"))
  }
}

export async function createAlbumFolder(
  albumId: string,
  payload: EventFolderCreatePayload,
): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/api/events/albums/${albumId}/folders`, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify(payload),
  })
  if (!response.ok) {
    throw new Error(await parseApiError(response, "Falha ao criar pasta"))
  }
}

export async function fetchEventAlbums(eventId: string, includeFolders = false) {
  const qs = includeFolders ? "?include_folders=true" : ""
  const response = await fetch(`${API_BASE_URL}/api/events/${eventId}/albums${qs}`, {
    headers: authHeaders(),
    cache: "no-store",
  })
  if (!response.ok) {
    throw new Error(await parseApiError(response, "Falha ao carregar álbuns do evento"))
  }
  const data: ApiAlbum[] = await response.json()
  return data.map((a) => mapApiAlbumToAlbum(a))
}
