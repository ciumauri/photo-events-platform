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

export type StripeMode = "live" | "test"

export interface AdminStripeCommissionTier {
  sales_min_brl: number
  sales_max_brl: number | null
  platform_fee_percent: number
}

export interface AdminStripeSettings {
  stripe_mode: StripeMode
  stripe_live_publishable_key: string | null
  stripe_test_publishable_key: string | null
  live_secret_configured: boolean
  test_secret_configured: boolean
  live_webhook_secret_configured: boolean
  test_webhook_secret_configured: boolean
  commission_tiers: AdminStripeCommissionTier[]
}

export type AdminStripeSettingsPatch = {
  stripe_mode?: StripeMode
  stripe_live_publishable_key?: string | null
  stripe_test_publishable_key?: string | null
  stripe_live_secret?: string | null
  stripe_test_secret?: string | null
  stripe_live_webhook_secret?: string | null
  stripe_test_webhook_secret?: string | null
  commission_tiers?: AdminStripeCommissionTier[]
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

export async function adminGetStripeSettings(): Promise<AdminStripeSettings> {
  return adminFetch(`${ADMIN_API}/stripe-settings`)
}

export async function adminPatchStripeSettings(
  data: AdminStripeSettingsPatch,
): Promise<AdminStripeSettings> {
  return adminFetch(`${ADMIN_API}/stripe-settings`, {
    method: "PATCH",
    body: JSON.stringify(data),
  })
}

export type MercadoPagoMode = "production" | "test"

export interface AdminMercadoPagoSettings {
  mp_mode: MercadoPagoMode
  production_public_key: string | null
  test_public_key: string | null
  production_access_token_configured: boolean
  test_access_token_configured: boolean
  production_webhook_secret_configured: boolean
  test_webhook_secret_configured: boolean
}

export type AdminMercadoPagoSettingsPatch = {
  mp_mode?: MercadoPagoMode
  production_public_key?: string | null
  test_public_key?: string | null
  production_access_token?: string | null
  test_access_token?: string | null
  production_webhook_secret?: string | null
  test_webhook_secret?: string | null
}

export async function adminGetMercadoPagoSettings(): Promise<AdminMercadoPagoSettings> {
  return adminFetch(`${ADMIN_API}/mercado-pago-settings`)
}

export async function adminPatchMercadoPagoSettings(
  data: AdminMercadoPagoSettingsPatch,
): Promise<AdminMercadoPagoSettings> {
  return adminFetch(`${ADMIN_API}/mercado-pago-settings`, {
    method: "PATCH",
    body: JSON.stringify(data),
  })
}

export type PaymentRoutingProvider = "none" | "stripe" | "mercado_pago"

export interface AdminPaymentRouting {
  pix_provider: PaymentRoutingProvider
  card_provider: PaymentRoutingProvider
}

export type AdminPaymentRoutingPatch = {
  pix_provider?: PaymentRoutingProvider
  card_provider?: PaymentRoutingProvider
}

export async function adminGetPaymentRouting(): Promise<AdminPaymentRouting> {
  return adminFetch(`${ADMIN_API}/payment-routing`)
}

export async function adminPatchPaymentRouting(
  data: AdminPaymentRoutingPatch,
): Promise<AdminPaymentRouting> {
  return adminFetch(`${ADMIN_API}/payment-routing`, {
    method: "PATCH",
    body: JSON.stringify(data),
  })
}

export interface AdminAlbumItem {
  id: string
  name: string
  photographer_id: string
  photographer_email: string
  status: string
  visible_in_public_list: boolean
  parent_album_id: string | null
  allows_subalbums: boolean
  date: string
}

export interface AdminAlbumListResponse {
  items: AdminAlbumItem[]
  total: number
  skip: number
  limit: number
}

export async function adminListAlbums(options: {
  skip?: number
  limit?: number
  search?: string
  photographer_id?: string
}): Promise<AdminAlbumListResponse> {
  const params = new URLSearchParams()
  if (options.skip !== undefined) params.append("skip", String(options.skip))
  if (options.limit !== undefined) params.append("limit", String(options.limit))
  if (options.search?.trim()) params.append("search", options.search.trim())
  if (options.photographer_id) params.append("photographer_id", options.photographer_id)
  const q = params.toString()
  return adminFetch(`${ADMIN_API}/albums${q ? `?${q}` : ""}`)
}

export async function adminPatchAlbumVisibility(
  albumId: string,
  visible_in_public_list: boolean,
): Promise<AdminAlbumItem> {
  return adminFetch(`${ADMIN_API}/albums/${albumId}/visibility`, {
    method: "PATCH",
    body: JSON.stringify({ visible_in_public_list }),
  })
}

export async function adminDeleteAlbum(albumId: string): Promise<void> {
  const response = await fetch(`${ADMIN_API}/albums/${albumId}`, {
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

/** Totais de caixa (pedidos pagos) e comissão da plataforma */
export interface AdminFinanceSummary {
  platform_fee_percent: string
  paid_orders_count: number
  total_gross_brl: string
  total_platform_fee_brl: string
  total_photographer_net_brl: string
  by_payment_provider: Record<string, string>
}

export interface AdminSaleRow {
  order_id: string
  created_at: string
  gross_amount_brl: string
  platform_fee_brl: string
  photographer_net_brl: string
  payment_provider: string | null
  mercado_pago_payment_id: string | null
  stripe_payment_intent_id: string | null
  album_id: string
  album_name: string
  photographer_id: string
  photographer_email: string
  customer_email: string | null
}

export interface AdminSalesListResponse {
  items: AdminSaleRow[]
  total: number
  skip: number
  limit: number
}

export interface AdminWithdrawalRow {
  id: string
  created_at: string
  amount_brl: string
  album_id: string
  album_name: string
  photographer_id: string
  photographer_email: string
  reference_id: string | null
}

export interface AdminWithdrawalsListResponse {
  items: AdminWithdrawalRow[]
  total: number
  skip: number
  limit: number
}

export async function adminGetFinanceSummary(): Promise<AdminFinanceSummary> {
  return adminFetch(`${ADMIN_API}/finance/summary`)
}

export async function adminListFinanceSales(options: {
  skip?: number
  limit?: number
  search?: string
}): Promise<AdminSalesListResponse> {
  const params = new URLSearchParams()
  if (options.skip !== undefined) params.append("skip", String(options.skip))
  if (options.limit !== undefined) params.append("limit", String(options.limit))
  if (options.search?.trim()) params.append("search", options.search.trim())
  const q = params.toString()
  return adminFetch(`${ADMIN_API}/finance/sales${q ? `?${q}` : ""}`)
}

export async function adminListFinanceWithdrawals(options: {
  skip?: number
  limit?: number
}): Promise<AdminWithdrawalsListResponse> {
  const params = new URLSearchParams()
  if (options.skip !== undefined) params.append("skip", String(options.skip))
  if (options.limit !== undefined) params.append("limit", String(options.limit))
  const q = params.toString()
  return adminFetch(`${ADMIN_API}/finance/withdrawals${q ? `?${q}` : ""}`)
}

/** Pedidos de saque PIX (fila para o admin transferir e marcar como pago). */
export interface AdminWithdrawalRequestItem {
  id: string
  user_id: string
  photographer_email: string
  album_id: string
  album_name: string
  amount_brl: string
  pix_key_snapshot: string
  pix_key_type_snapshot: string | null
  account_holder_snapshot: string | null
  status: string
  admin_notes: string | null
  created_at: string
  processed_at: string | null
}

export interface AdminWithdrawalRequestListResponse {
  items: AdminWithdrawalRequestItem[]
  total: number
  skip: number
  limit: number
}

export async function adminListWithdrawalRequests(options: {
  skip?: number
  limit?: number
  status?: string
}): Promise<AdminWithdrawalRequestListResponse> {
  const params = new URLSearchParams()
  if (options.skip !== undefined) params.append("skip", String(options.skip))
  if (options.limit !== undefined) params.append("limit", String(options.limit))
  if (options.status?.trim()) params.append("status", options.status.trim())
  const q = params.toString()
  return adminFetch(`${ADMIN_API}/finance/withdrawal-requests${q ? `?${q}` : ""}`)
}

export async function adminPatchWithdrawalRequest(
  requestId: string,
  body: { status: "PAID" | "REJECTED"; admin_notes?: string | null },
): Promise<AdminWithdrawalRequestItem> {
  return adminFetch(`${ADMIN_API}/finance/withdrawal-requests/${requestId}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  })
}
