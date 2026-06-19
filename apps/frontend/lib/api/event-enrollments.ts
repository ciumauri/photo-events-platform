import { API_BASE_URL } from "./config"
import { getAccessToken } from "./auth"
import { resolveCoverImageUrl } from "./albums"
import { coerceBooleanish } from "@/lib/utils"

export type EnrollmentStatus = "PENDING" | "APPROVED" | "REJECTED"

export interface EventEnrollment {
  id: string
  event_id: string
  user_id: string
  user_email: string
  status: EnrollmentStatus
  event_name?: string | null
  event_start_date?: string | null
  event_end_date?: string | null
  event_location?: string | null
  event_cover_image?: string | null
  organizer_name?: string | null
  organizer_slug?: string | null
  event_category_slug?: string | null
  event_price_per_photo?: string | number | null
  event_price_per_photo_max?: string | number | null
  event_allow_free_download?: boolean
  album_count?: number
  created_at: string
  reviewed_at?: string | null
}

export interface EventEnrollmentView {
  id: string
  eventId: string
  userId: string
  userEmail: string
  status: EnrollmentStatus
  eventName: string
  eventStartDate: Date | null
  eventEndDate: Date | null
  eventLocation: string
  eventCoverImage: string
  organizerName: string
  organizerSlug: string
  eventCategorySlug: string
  eventPricePerPhoto?: number
  eventPricePerPhotoMax?: number
  eventAllowFreeDownload: boolean
  albumCount: number
  createdAt: Date
  reviewedAt: Date | null
}

function mapEnrollment(api: EventEnrollment): EventEnrollmentView {
  return {
    id: api.id,
    eventId: api.event_id,
    userId: api.user_id,
    userEmail: api.user_email,
    status: api.status,
    eventName: api.event_name ?? "Evento",
    eventStartDate: api.event_start_date ? new Date(api.event_start_date) : null,
    eventEndDate: api.event_end_date ? new Date(api.event_end_date) : null,
    eventLocation: api.event_location ?? "",
    eventCoverImage: resolveCoverImageUrl(api.event_cover_image),
    organizerName: api.organizer_name ?? "",
    organizerSlug: api.organizer_slug ?? "",
    eventCategorySlug: api.event_category_slug ?? "",
    eventPricePerPhoto:
      api.event_price_per_photo != null ? Number(api.event_price_per_photo) : undefined,
    eventPricePerPhotoMax:
      api.event_price_per_photo_max != null ? Number(api.event_price_per_photo_max) : undefined,
    eventAllowFreeDownload: coerceBooleanish(api.event_allow_free_download),
    albumCount: api.album_count ?? 0,
    createdAt: new Date(api.created_at),
    reviewedAt: api.reviewed_at ? new Date(api.reviewed_at) : null,
  }
}

function authHeaders(): Record<string, string> {
  const token = getAccessToken()
  if (!token) throw new Error("Usuário não autenticado")
  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  }
}

async function parseError(response: Response, fallback: string): Promise<string> {
  try {
    const data = await response.json()
    if (typeof data.detail === "string") return data.detail
  } catch {
    // ignore
  }
  return fallback
}

export async function fetchMyEventEnrollments(): Promise<EventEnrollmentView[]> {
  const response = await fetch(`${API_BASE_URL}/api/events/my-enrollments`, {
    headers: authHeaders(),
    cache: "no-store",
  })
  if (!response.ok) {
    throw new Error(await parseError(response, "Falha ao carregar inscrições"))
  }
  const data: EventEnrollment[] = await response.json()
  return data.map(mapEnrollment)
}

export async function enrollInEvent(eventId: string): Promise<EventEnrollment> {
  const response = await fetch(`${API_BASE_URL}/api/events/${eventId}/enroll`, {
    method: "POST",
    headers: authHeaders(),
  })
  if (!response.ok) {
    throw new Error(await parseError(response, "Falha ao inscrever-se"))
  }
  return response.json()
}

export async function fetchPendingEventEnrollments(eventId: string): Promise<EventEnrollment[]> {
  return fetchEventEnrollments(eventId, "PENDING")
}

export type EventEnrollmentFilter = EnrollmentStatus | "ALL"

export async function fetchEventEnrollments(
  eventId: string,
  status: EventEnrollmentFilter = "ALL",
): Promise<EventEnrollment[]> {
  const params = new URLSearchParams({ status })
  const response = await fetch(
    `${API_BASE_URL}/api/events/${eventId}/enrollments?${params.toString()}`,
    {
      headers: authHeaders(),
      cache: "no-store",
    },
  )
  if (!response.ok) {
    throw new Error(await parseError(response, "Falha ao carregar inscrições"))
  }
  return response.json()
}

export async function approveEventEnrollment(
  eventId: string,
  enrollmentId: string,
): Promise<EventEnrollment> {
  const response = await fetch(
    `${API_BASE_URL}/api/events/${eventId}/enrollments/${enrollmentId}/approve`,
    { method: "POST", headers: authHeaders() },
  )
  if (!response.ok) {
    throw new Error(await parseError(response, "Falha ao aprovar inscrição"))
  }
  return response.json()
}

export async function rejectEventEnrollment(
  eventId: string,
  enrollmentId: string,
): Promise<EventEnrollment> {
  const response = await fetch(
    `${API_BASE_URL}/api/events/${eventId}/enrollments/${enrollmentId}/reject`,
    { method: "POST", headers: authHeaders() },
  )
  if (!response.ok) {
    throw new Error(await parseError(response, "Falha ao recusar inscrição"))
  }
  return response.json()
}

export function enrollmentStatusLabel(status: EnrollmentStatus): string {
  switch (status) {
    case "PENDING":
      return "Aguardando aprovação"
    case "APPROVED":
      return "Aprovada"
    case "REJECTED":
      return "Recusada"
    default:
      return status
  }
}

export function enrollmentStatusBadgeClass(status: EnrollmentStatus): string {
  switch (status) {
    case "APPROVED":
      return "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
    case "REJECTED":
      return "border-destructive/30 bg-destructive/10 text-destructive"
    default:
      return "border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-200"
  }
}
