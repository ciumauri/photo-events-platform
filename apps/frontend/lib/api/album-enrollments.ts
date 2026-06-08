import { API_BASE_URL } from "./config"
import { getAccessToken } from "./auth"
import { mapApiAlbumToAlbum, type ApiAlbum } from "./albums"
import type { Album } from "../types"

export type EnrollmentStatus = "PENDING" | "APPROVED" | "REJECTED"

export interface AlbumEnrollment {
  id: string
  album_id: string
  user_id: string
  user_email: string
  status: EnrollmentStatus
  album_name?: string | null
  created_at: string
  reviewed_at?: string | null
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

export async function fetchAvailableEvents(): Promise<Album[]> {
  const response = await fetch(`${API_BASE_URL}/api/albums/available`, {
    cache: "no-store",
  })
  if (!response.ok) {
    throw new Error(await parseError(response, "Falha ao carregar eventos"))
  }
  const data: ApiAlbum[] = await response.json()
  return data.map((a) => mapApiAlbumToAlbum(a))
}

export async function fetchMyEnrollments(): Promise<AlbumEnrollment[]> {
  const response = await fetch(`${API_BASE_URL}/api/albums/my-enrollments`, {
    headers: authHeaders(),
    cache: "no-store",
  })
  if (!response.ok) {
    throw new Error(await parseError(response, "Falha ao carregar inscrições"))
  }
  return response.json()
}

export async function enrollInAlbum(albumId: string): Promise<AlbumEnrollment> {
  const response = await fetch(`${API_BASE_URL}/api/albums/${albumId}/enroll`, {
    method: "POST",
    headers: authHeaders(),
  })
  if (!response.ok) {
    throw new Error(await parseError(response, "Falha ao inscrever-se"))
  }
  return response.json()
}

export async function fetchPendingEnrollments(albumId: string): Promise<AlbumEnrollment[]> {
  const response = await fetch(`${API_BASE_URL}/api/albums/${albumId}/enrollments`, {
    headers: authHeaders(),
    cache: "no-store",
  })
  if (!response.ok) {
    throw new Error(await parseError(response, "Falha ao carregar inscrições pendentes"))
  }
  return response.json()
}

export async function approveEnrollment(
  albumId: string,
  enrollmentId: string,
): Promise<AlbumEnrollment> {
  const response = await fetch(
    `${API_BASE_URL}/api/albums/${albumId}/enrollments/${enrollmentId}/approve`,
    { method: "POST", headers: authHeaders() },
  )
  if (!response.ok) {
    throw new Error(await parseError(response, "Falha ao aprovar inscrição"))
  }
  return response.json()
}

export async function rejectEnrollment(
  albumId: string,
  enrollmentId: string,
): Promise<AlbumEnrollment> {
  const response = await fetch(
    `${API_BASE_URL}/api/albums/${albumId}/enrollments/${enrollmentId}/reject`,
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
