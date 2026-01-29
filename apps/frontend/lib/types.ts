export interface User {
  id: string
  name?: string
  email: string
  avatar?: string
  role: 'customer' | 'photographer' | 'CLIENT' | 'PHOTOGRAPHER' | 'ADMIN'
  slug?: string | null
  createdAt?: Date
  created_at?: string
}

export interface Event {
  id: string
  name: string
  date: Date
  location: string
  coverImage: string
  photographerId: string
  photographerName: string
  photographerSlug: string // nick na URL: registraae.com/fotografo
  totalPhotos: number
  pricePerPhoto: number
  category: string
  allowFreeDownload?: boolean
  allowProgressiveDiscount?: boolean
}

export interface Photo {
  id: string
  eventId: string
  thumbnailUrl: string // URL com marca d'agua
  originalUrl?: string // URL original (so apos compra)
  price: number
  isPurchased: boolean
  purchasedAt?: Date
}

export interface CartItem {
  photo: Photo
  event: Event
}

export interface Purchase {
  id: string
  userId: string
  photoId: string
  eventId: string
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
  events: EventBalance[]
}

export interface EventBalance {
  eventId: string
  eventName: string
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
  totalEvents: number
  totalPhotos: number
  totalSales: number
  totalRevenue: number
  pendingWithdrawal: number
  recentSales: RecentSale[]
}

export interface RecentSale {
  id: string
  photoId: string
  eventName: string
  amount: number
  date: Date
  customerName?: string
}
