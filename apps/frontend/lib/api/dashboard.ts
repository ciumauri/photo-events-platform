/**
 * API do dashboard do fotógrafo (stats e wallet reais do backend).
 */
import { API_BASE_URL, API_ENDPOINTS } from "./config"
import { getAccessToken } from "./auth"
import type { PayoutPixKeyType } from "./auth"
import type { DashboardStats, Wallet, RecentSale, AlbumBalance, AlbumPerformance } from "../types"

interface DashboardStatsDto {
  total_albums: number
  total_photos: number
  total_sales: number
  total_revenue: string
  pending_withdrawal: string
  recent_sales: {
    id: string
    photo_id?: string
    album_name: string
    amount: string
    date: string
    customer_name?: string
  }[]
  album_performance?: {
    album_id: string
    album_name: string
    cover_image_url?: string | null
    location?: string | null
    date: string
    revenue: string
    conversion_rate: number
    photos_sold: number
    total_photos: number
    visibility: string
    category?: string | null
    status: string
  }[]
}

interface DashboardWalletDto {
  photographer_id: string
  total_balance: string
  available_balance: string
  pending_balance: string
  albums: {
    album_id: string
    album_name: string
    total_sales: string
    pending_amount: string
    available_amount: string
    withdrawn_amount: string
  }[]
}

function mapStats(dto: DashboardStatsDto): DashboardStats {
  return {
    totalAlbums: dto.total_albums,
    totalPhotos: dto.total_photos,
    totalSales: dto.total_sales,
    totalRevenue: parseFloat(dto.total_revenue) || 0,
    pendingWithdrawal: parseFloat(dto.pending_withdrawal) || 0,
    recentSales: (dto.recent_sales || []).map(
      (s): RecentSale => ({
        id: s.id,
        photoId: s.photo_id ?? "",
        albumName: s.album_name,
        amount: parseFloat(s.amount) || 0,
        date: new Date(s.date),
        customerName: s.customer_name,
      })
    ),
    albumPerformance: (dto.album_performance || []).map(
      (a): AlbumPerformance => ({
        albumId: a.album_id,
        albumName: a.album_name,
        coverImageUrl: a.cover_image_url,
        location: a.location,
        date: new Date(a.date),
        revenue: parseFloat(a.revenue) || 0,
        conversionRate: a.conversion_rate ?? 0,
        photosSold: a.photos_sold ?? 0,
        totalPhotos: a.total_photos ?? 0,
        visibility: a.visibility === "public" ? "public" : "private",
        category: a.category,
        status:
          a.status === "published" || a.status === "archived" ? a.status : "draft",
      })
    ),
  }
}

function mapWallet(dto: DashboardWalletDto): Wallet {
  return {
    photographerId: dto.photographer_id,
    totalBalance: parseFloat(dto.total_balance) || 0,
    availableBalance: parseFloat(dto.available_balance) || 0,
    pendingBalance: parseFloat(dto.pending_balance) || 0,
    albums: (dto.albums || []).map(
      (a): AlbumBalance => ({
        albumId: a.album_id,
        albumName: a.album_name,
        totalSales: parseFloat(a.total_sales) || 0,
        pendingAmount: parseFloat(a.pending_amount) || 0,
        availableAmount: parseFloat(a.available_amount) || 0,
        withdrawnAmount: parseFloat(a.withdrawn_amount) || 0,
      })
    ),
  }
}

export async function fetchDashboardStats(): Promise<DashboardStats> {
  const token = getAccessToken()
  if (!token) throw new Error("Não autenticado")

  const res = await fetch(`${API_BASE_URL}${API_ENDPOINTS.dashboardStats}`, {
    method: "GET",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    cache: "no-store",
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error((err.detail as string) || res.statusText)
  }
  const dto: DashboardStatsDto = await res.json()
  return mapStats(dto)
}

export async function fetchDashboardWallet(): Promise<Wallet> {
  const token = getAccessToken()
  if (!token) throw new Error("Não autenticado")

  const res = await fetch(`${API_BASE_URL}${API_ENDPOINTS.dashboardWallet}`, {
    method: "GET",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    cache: "no-store",
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error((err.detail as string) || res.statusText)
  }
  const dto: DashboardWalletDto = await res.json()
  return mapWallet(dto)
}

export interface WithdrawalRequestResponse {
  id: string
  album_id: string
  amount_brl: string
  status: string
  pix_key_snapshot: string
  created_at: string
}

/**
 * Solicita saque PIX para um álbum (usa chave do perfil se pix_key omitido).
 */
export async function createWithdrawalRequest(body: {
  album_id: string
  amount_brl: number
  pix_key?: string | null
  pix_key_type?: PayoutPixKeyType | null
  account_holder?: string | null
}): Promise<WithdrawalRequestResponse> {
  const token = getAccessToken()
  if (!token) throw new Error("Não autenticado")

  const res = await fetch(`${API_BASE_URL}${API_ENDPOINTS.dashboardWithdrawals}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error((err.detail as string) || res.statusText)
  }
  return res.json()
}
