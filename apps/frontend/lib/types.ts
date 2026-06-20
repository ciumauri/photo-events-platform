export type UserPlan = 'FREE' | 'PRO' | 'PRO_PLUS' | 'ENTERPRISE'

export interface User {
  id: string
  name?: string
  email: string
  avatar?: string
  /** URL da foto do badge (API /me); também pode vir como badge_image_url da API */
  badge_image_url?: string | null
  role: 'customer' | 'photographer' | 'CLIENT' | 'PHOTOGRAPHER' | 'ADMIN'
  plan?: UserPlan
  slug?: string | null
  createdAt?: Date
  created_at?: string
  /** Chave PIX cadastrada para receber repasses (GET /api/auth/me) */
  payout_pix_key?: string | null
  payout_pix_key_type?: string | null
  payout_account_holder?: string | null
}

export interface Album {
  id: string
  name: string
  date: Date
  location: string
  coverImage: string
  photographerId: string
  photographerName: string
  photographerSlug: string // nick na URL: registraae.com/fotografo
  /** Foto do fotógrafo no pill do badge (URL assinada da API) */
  photographerBadgeUrl?: string | null
  totalPhotos: number
  /** Ausente quando a API envia `price_per_photo` null (não confundir com gratuito). */
  pricePerPhoto?: number
  /** Slug da opção do catálogo (ex.: mountain-bike); exibido no card/form. */
  category: string
  /** Slug agregado para chips (corrida, festas, …) derivado do enum da API. */
  categoryGroup: string
  allowFreeDownload?: boolean
  allowProgressiveDiscount?: boolean
  /** Álbum-pai (pasta por data/sessão) */
  parentAlbumId?: string | null
  /** Se true, pode criar pastas internas (ex.: Treino Semanal → 16/04/2026) */
  allowsSubalbums?: boolean
  subalbumCount?: number
  /** Aparece na home (/) e na listagem pública do perfil do fotógrafo */
  visibleInPublicList?: boolean
  /** Evento aceita inscrição aberta de fotógrafos */
  acceptsEnrollments?: boolean
  /** Álbum pertence a um evento (inscrições ficam no evento, não no álbum). */
  eventId?: string | null
  /** owner | upload — papel do usuário autenticado neste álbum */
  accessRole?: "owner" | "upload" | null
}

export interface Photo {
    id: string
    albumId: string
    thumbnailUrl: string // URL com marca d'agua
    originalUrl?: string // URL original (so apos compra)
    price: number
    isPurchased: boolean
    purchasedAt?: Date
    ai_processed?: boolean // Processada com IA
    /** pending | processing | ready | failed — fila Celery / pipeline de derivados */
    processingStatus?: string
    /** Pasta de origem (busca facial em subálbuns) */
    folderName?: string | null
    /** Confiança do match facial 0–100 */
    matchConfidence?: number
}

export interface CartItem {
  photo: Photo
  album: Album
}

export interface Purchase {
  id: string
  userId: string
  photoId: string
  albumId: string
  amount: number
  paymentMethod: 'pix' | 'card'
  status: 'pending' | 'confirmed' | 'failed'
  createdAt: Date
  confirmedAt?: Date
}

export interface Wallet {
  photographerId: string
  totalBalance: number
  availableBalance: number
  pendingBalance: number
  albums: AlbumBalance[]
}

export interface AlbumBalance {
  albumId: string
  albumName: string
  totalSales: number
  pendingAmount: number
  availableAmount: number
  withdrawnAmount: number
}

export interface FacialSearchResult {
  photoId: string
  confidence: number
  photo: Photo
}

export interface DashboardStats {
  totalAlbums: number
  totalPhotos: number
  totalSales: number
  totalRevenue: number
  pendingWithdrawal: number
  recentSales: RecentSale[]
  albumPerformance: AlbumPerformance[]
}

export interface AlbumPerformance {
  albumId: string
  albumName: string
  coverImageUrl?: string | null
  location?: string | null
  date: Date
  revenue: number
  conversionRate: number
  photosSold: number
  totalPhotos: number
  visibility: "public" | "private"
  category?: string | null
  status: "draft" | "published" | "archived"
}

export interface RecentSale {
  id: string
  photoId: string
  albumName: string
  amount: number
  date: Date
  customerName?: string
}
