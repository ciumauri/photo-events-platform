/**
 * API de eventos (Evento → Álbum → Pasta)
 * Ex.: São João 2026 → São Gonçalo → dia 1
 */

import { API_BASE_URL } from "./config"
import { getAccessToken } from "./auth"
import { coerceBooleanish } from "@/lib/utils"
import { mapApiAlbumToAlbum, type ApiAlbum } from "./albums"
import { parseApiError } from "./parse-api-error"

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

function authHeaders(): Record<string, string> {
  const token = getAccessToken()
  if (!token) throw new Error("Usuário não autenticado")
  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  }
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
    coverImage: api.cover_image ?? "",
    category: api.category ?? "",
    categorySlug: api.category_slug ?? "",
    pricePerPhoto:
      api.price_per_photo != null ? Number(api.price_per_photo) : undefined,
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

export async function fetchAvailableEventsFromApi(): Promise<Event[]> {
  const response = await fetch(`${API_BASE_URL}/api/events/available`, {
    cache: "no-store",
  })
  if (!response.ok) {
    throw new Error(await parseApiError(response, "Falha ao carregar eventos"))
  }
  const data: ApiEvent[] = await response.json()
  return data.map(mapApiEventToEvent)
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
