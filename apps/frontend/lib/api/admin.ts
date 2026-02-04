/**
 * API client para administração (usuários, bloqueio, storage)
 * Nomes e tipos esperados pela página /admin/page.tsx
 */

import { API_BASE_URL } from "./config"
import { getAccessToken } from "./auth"
import type { User, UserPlan } from "../types"

export type AdminUserRole = "CLIENT" | "PHOTOGRAPHER" | "ADMIN"

export interface AdminUser extends User {
  role: AdminUserRole
  plan?: UserPlan
  is_blocked: boolean
  block_reason: string | null
}

export interface AdminUserUpdate {
  is_blocked?: boolean
  block_reason?: string | null
  plan?: UserPlan
}

export interface AdminUsersResponse {
  items: AdminUser[]
  total: number
  skip: number
  limit: number
}

export interface AdminStorageStats {
  total_users: number
  total_events: number
  total_photos: number
  by_photographer: Array<{
    user_id: string
    email: string
    slug: string | null
    events_count: number
    photos_count: number
  }>
}

const ADMIN_API = `${API_BASE_URL}/api/admin`

async function adminFetch(url: string, options: RequestInit = {}) {
  const token = getAccessToken()
  if (!token) {
    throw new Error("Usuário não autenticado")
  }

  const response = await fetch(url, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...options.headers,
    },
  })

  if (!response.ok) {
    let errorMessage = response.statusText
    try {
      const data = await response.json()
      errorMessage = data.detail || data.message || errorMessage
    } catch {
      // ignore
    }
    throw new Error(errorMessage)
  }

  return response.json()
}

/**
 * Lista usuários com paginação e filtros
 */
export async function adminListUsers(options: {
  skip?: number
  limit?: number
  role?: AdminUserRole
  search_email?: string
}): Promise<AdminUsersResponse> {
  const params = new URLSearchParams()
  if (options.skip !== undefined) params.append("skip", options.skip.toString())
  if (options.limit !== undefined) params.append("limit", options.limit.toString())
  if (options.role) params.append("role", options.role)
  if (options.search_email) params.append("search_email", options.search_email)

  return adminFetch(`${ADMIN_API}/users?${params.toString()}`)
}

/**
 * Obtém um usuário por ID
 */
export async function adminGetUser(userId: string): Promise<AdminUser> {
  return adminFetch(`${ADMIN_API}/users/${userId}`)
}

/**
 * Bloqueia ou desbloqueia um usuário
 */
export async function adminUpdateUserBlock(userId: string, data: AdminUserUpdate): Promise<AdminUser> {
  return adminFetch(`${ADMIN_API}/users/${userId}`, {
    method: "PATCH",
    body: JSON.stringify(data),
  })
}

/**
 * Exclui um usuário (com cascade dos dados relacionados)
 */
export async function adminDeleteUser(userId: string): Promise<void> {
  const response = await fetch(`${ADMIN_API}/users/${userId}`, {
    method: "DELETE",
    headers: {
      Authorization: `Bearer ${getAccessToken()}`,
    },
  })

  if (!response.ok) {
    let errorMessage = response.statusText
    try {
      const data = await response.json()
      errorMessage = data.detail || data.message || errorMessage
    } catch {
      // ignore
    }
    throw new Error(errorMessage)
  }
}

/**
 * Obtém estatísticas de armazenamento
 */
export async function adminGetStorageStats(): Promise<AdminStorageStats> {
  return adminFetch(`${ADMIN_API}/storage`)
}
