/**
 * API para membros e convites de colaboração em álbuns
 */

import { API_BASE_URL } from "./config"
import { getAccessToken } from "./auth"
import { mapApiAlbumToAlbum, type ApiAlbum } from "./albums"
import type { Album } from "../types"

export interface AlbumMember {
  id: string
  album_id: string
  user_id: string
  email: string
  invited_by?: string | null
  created_at: string
}

export interface AlbumInvitation {
  id: string
  album_id: string
  token: string
  email?: string | null
  expires_at: string
  accepted_at?: string | null
  created_at: string
  invite_path: string
}

export interface AlbumInvitationPreview {
  album_id: string
  album_name: string
  album_date: string
  album_location?: string | null
  email_restricted: boolean
  expires_at: string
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
    if (data.detail) return JSON.stringify(data.detail)
  } catch {
    // ignore
  }
  return fallback
}

export async function fetchAlbumMembers(albumId: string): Promise<AlbumMember[]> {
  const response = await fetch(`${API_BASE_URL}/api/albums/${albumId}/members`, {
    headers: authHeaders(),
    cache: "no-store",
  })
  if (!response.ok) {
    throw new Error(await parseError(response, "Falha ao carregar fotógrafos"))
  }
  return response.json()
}

export async function addAlbumMemberByEmail(albumId: string, email: string): Promise<AlbumMember> {
  const response = await fetch(`${API_BASE_URL}/api/albums/${albumId}/members`, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({ email }),
  })
  if (!response.ok) {
    throw new Error(await parseError(response, "Falha ao associar fotógrafo"))
  }
  return response.json()
}

export async function removeAlbumMember(albumId: string, userId: string): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/api/albums/${albumId}/members/${userId}`, {
    method: "DELETE",
    headers: authHeaders(),
  })
  if (!response.ok) {
    throw new Error(await parseError(response, "Falha ao remover fotógrafo"))
  }
}

export async function fetchAlbumInvitations(albumId: string): Promise<AlbumInvitation[]> {
  const response = await fetch(`${API_BASE_URL}/api/albums/${albumId}/invitations`, {
    headers: authHeaders(),
    cache: "no-store",
  })
  if (!response.ok) {
    throw new Error(await parseError(response, "Falha ao carregar convites"))
  }
  return response.json()
}

export async function createAlbumInvitation(
  albumId: string,
  options?: { email?: string; expires_in_days?: number }
): Promise<AlbumInvitation> {
  const response = await fetch(`${API_BASE_URL}/api/albums/${albumId}/invitations`, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({
      email: options?.email || null,
      expires_in_days: options?.expires_in_days ?? 14,
    }),
  })
  if (!response.ok) {
    throw new Error(await parseError(response, "Falha ao criar convite"))
  }
  return response.json()
}

export async function fetchInvitationPreview(token: string): Promise<AlbumInvitationPreview> {
  const response = await fetch(`${API_BASE_URL}/api/album-invitations/${token}`, {
    cache: "no-store",
  })
  if (!response.ok) {
    throw new Error(await parseError(response, "Convite inválido ou expirado"))
  }
  return response.json()
}

export async function acceptAlbumInvitation(token: string): Promise<{ album_id: string; message: string }> {
  const response = await fetch(`${API_BASE_URL}/api/album-invitations/${token}/accept`, {
    method: "POST",
    headers: authHeaders(),
  })
  if (!response.ok) {
    throw new Error(await parseError(response, "Falha ao aceitar convite"))
  }
  return response.json()
}

export async function fetchCollaboratingAlbums(): Promise<Album[]> {
  const response = await fetch(`${API_BASE_URL}/api/albums/collaborating`, {
    headers: authHeaders(),
    cache: "no-store",
  })
  if (!response.ok) {
    throw new Error(await parseError(response, "Falha ao carregar álbuns para enviar"))
  }
  const data: ApiAlbum[] = await response.json()
  return data.map((a) => mapApiAlbumToAlbum(a))
}
