/**
 * API functions para pedidos
 */

import { API_BASE_URL } from "./config"

export interface OrderItemCreate {
  photo_id: string
  price: number
}

export type PaymentMethod = "pix" | "card"

export interface OrderCreate {
  album_id: string
  items: OrderItemCreate[]
  /** O gateway efectivo (Stripe, Mercado Pago) resulta do encaminhamento no admin. */
  payment_method: PaymentMethod
  /** Obrigatório com PIX via Mercado Pago: o servidor confirma na API se está aprovado. */
  mercado_pago_payment_id?: number
  /** Obrigatório com cartão Stripe: PaymentIntent aprovado (pi_...). */
  stripe_payment_intent_id?: string
}

export interface GuestOrderCreate {
  album_id: string
  customer_email: string
  customer_name?: string
  items: OrderItemCreate[]
  payment_method: PaymentMethod
  mercado_pago_payment_id?: number
  stripe_payment_intent_id?: string
}

export interface OrderResponse {
  id: string
  user_id?: string
  customer_email?: string
  album_id: string
  total_amount: number
  status: "PENDING" | "PAID" | "CANCELED"
  payment_provider?: string
  created_at: string
  items: Array<{
    id: string
    photo_id: string
    price: number
  }>
}

export interface GuestOrderCheckoutResponse extends OrderResponse {
  access_token: string
  refresh_token: string
  token_type: string
  is_new_user: boolean
  user: {
    id: string
    email: string
    role: string
    plan?: string | null
    slug?: string | null
  }
}

/**
 * Cria um pedido (requer autenticação)
 */
export async function createOrder(data: OrderCreate): Promise<OrderResponse> {
  const token = localStorage.getItem("access_token")
  
  if (!token) {
    throw new Error("Usuário não autenticado")
  }

  try {
    const response = await fetch(`${API_BASE_URL}/api/orders/`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(data),
    })

    if (!response.ok) {
      const error = await response.json()
      throw new Error(error.detail || "Erro ao criar pedido")
    }

    return await response.json()
  } catch (error) {
    console.error("Error creating order:", error)
    throw error
  }
}

/**
 * Cria um pedido como convidado (não requer autenticação)
 */
export async function createGuestOrder(data: GuestOrderCreate): Promise<GuestOrderCheckoutResponse> {
  try {
    const response = await fetch(`${API_BASE_URL}/api/orders/guest`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(data),
    })

    if (!response.ok) {
      const error = await response.json()
      throw new Error(error.detail || "Erro ao criar pedido")
    }

    return (await response.json()) as GuestOrderCheckoutResponse
  } catch (error) {
    console.error("Error creating guest order:", error)
    throw error
  }
}

/**
 * Busca um pedido por ID
 */
export async function getOrder(orderId: string): Promise<OrderResponse> {
  const token = localStorage.getItem("access_token")
  
  const headers: HeadersInit = {
    "Content-Type": "application/json",
  }
  
  if (token) {
    headers.Authorization = `Bearer ${token}`
  }

  try {
    const response = await fetch(`${API_BASE_URL}/api/orders/${orderId}`, {
      method: "GET",
      headers,
    })

    if (!response.ok) {
      const error = await response.json()
      throw new Error(error.detail || "Erro ao buscar pedido")
    }

    return await response.json()
  } catch (error) {
    console.error("Error fetching order:", error)
    throw error
  }
}
