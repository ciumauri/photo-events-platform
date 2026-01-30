/**
 * API do painel admin (apenas role ADMIN).
 */

import { API_BASE_URL } from "./config"
import { getAccessToken } from "./auth"

export type AdminUserRole = "CLIENT" | "PHOTOGRAPHER" | "ADMIN"

export interface AdminUser {
  id: string
  email: string
  role: AdminUserRole
  slug: string | null
  is_blocked: boolean
  block_reason: string | null
  created_at: string
}

export interface AdminUsersListResponse {
  items: AdminUser[]
  total: number
  skip: number
  limit: number
}

export interface AdminUserUpdatePayload {
  is_blocked?: boolean
  block_reason?: string | null
}

export interface StorageByPhotographer {
  user_id: string
  email: string
  slug: string | null
  events_count: number
  photos_count: number
}

export interface AdminStorageStats {
  total_users: number
  total_events: number
  total_photos: number
  by_photographer: StorageByPhotographer[]
}

function getAuthHeaders(): HeadersInit {
  const token = getAccessToken()
  if (!token) throw new Error("Usuário não autenticado")
  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  }
}

export interface ListUsersParams {
  skip?: number
  limit?: number
  role?: AdminUserRole
  search_email?: string
}

/**
 * Lista usuários com paginação e filtros.
 */
export async function adminListUsers(params: ListUsersParams = {}): Promise<AdminUsersListResponse> {
  const search = new URLSearchParams()
  if (params.skip != null) search.set("skip", String(params.skip))
  if (params.limit != null) search.set("limit", String(params.limit))
  if (params.role) search.set("role", params.role)
  if (params.search_email) search.set("search_email", params.search_email)
  const qs = search.toString()
  const url = `${API_BASE_URL}/api/admin/users${qs ? `?${qs}` : ""}`

  const response = await fetch(url, {
    method: "GET",
    headers: getAuthHeaders(),
    cache: "no-store",
  })

  if (!response.ok) {
    const data = await response.json().catch(() => ({}))
    throw new Error(data.detail || `Erro ao listar usuários: ${response.status}`)
  }

  return response.json()
}

/**
 * Obtém um usuário por ID.
 */
export async function adminGetUser(userId: string): Promise<AdminUser> {
  const response = await fetch(`${API_BASE_URL}/api/admin/users/${userId}`, {
    method: "GET",
    headers: getAuthHeaders(),
    cache: "no-store",
  })

  if (!response.ok) {
    if (response.status === 404) throw new Error("Usuário não encontrado")
    const data = await response.json().catch(() => ({}))
    throw new Error(data.detail || `Erro ao obter usuário: ${response.status}`)
  }

  return response.json()
}

/**
 * Atualiza bloqueio de usuário.
 */
export async function adminUpdateUserBlock(
  userId: string,
  payload: AdminUserUpdatePayload
): Promise<AdminUser> {
  const response = await fetch(`${API_BASE_URL}/api/admin/users/${userId}`, {
    method: "PATCH",
    headers: getAuthHeaders(),
    body: JSON.stringify(payload),
  })

  if (!response.ok) {
    const data = await response.json().catch(() => ({}))
    throw new Error(data.detail || `Erro ao atualizar usuário: ${response.status}`)
  }

  return response.json()
}

/**
 * Exclui usuário (em cascata). Não permite excluir a si mesmo ou outro ADMIN.
 */
export async function adminDeleteUser(userId: string): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/api/admin/users/${userId}`, {
    method: "DELETE",
    headers: getAuthHeaders(),
  })

  if (!response.ok) {
    const data = await response.json().catch(() => ({}))
    throw new Error(data.detail || `Erro ao excluir usuário: ${response.status}`)
  }
}

/**
 * Estatísticas de armazenamento (usuários, eventos, fotos; por fotógrafo).
 */
export async function adminGetStorageStats(): Promise<AdminStorageStats> {
  const response = await fetch(`${API_BASE_URL}/api/admin/storage`, {
    method: "GET",
    headers: getAuthHeaders(),
    cache: "no-store",
  })

  if (!response.ok) {
    const data = await response.json().catch(() => ({}))
    throw new Error(data.detail || `Erro ao obter estatísticas: ${response.status}`)
  }

  return response.json()
}
