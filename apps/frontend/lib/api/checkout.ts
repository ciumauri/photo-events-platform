/**
 * Configuração pública de checkout (sem auth): encaminhamento + chaves publicáveis.
 */

import { API_BASE_URL } from "./config"

export type CheckoutGateway = "stripe" | "mercado_pago"

export interface CheckoutMethodInfo {
  enabled: boolean
  provider: CheckoutGateway | null
  display_name: string
}

export interface PublicCheckoutConfig {
  pix: CheckoutMethodInfo
  card: CheckoutMethodInfo
  stripe: { publishable_key: string }
  mercado_pago: { public_key: string }
}

export interface MercadoPagoPixPaymentResult {
  payment_id: number
  status: string
  qr_code: string
  qr_code_base64: string
  /** Sessão para polling quando o body incluiu `photo_purchase`. */
  checkout_session_id?: string
}

/** Corpo alinhado a `PhotoPurchaseDraft` (backend). */
export type PhotoPurchaseDraftBody = {
  album_id: string
  items: { photo_id: string; price: number }[]
  customer_name?: string
}

/** Corpo alinhado a `PhotoPurchaseGroupDraft` (backend). */
export type PhotoPurchaseGroupDraftBody = {
  items: { album_id: string; photo_id: string; price: number }[]
  customer_name?: string
}

function buildAuthHeaders(accessToken: string | null | undefined): Record<string, string> {
  const h: Record<string, string> = { "Content-Type": "application/json" }
  if (accessToken) h.Authorization = `Bearer ${accessToken}`
  return h
}

/**
 * Cria pagamento PIX no Mercado Pago (QR + copia e cola). Requer PIX → MP no encaminhamento e access token.
 * Com `photo_purchase`, o backend cria sessão e dispara conclusão via webhook + polling.
 */
export async function createMercadoPagoPixPayment(
  body: {
    transaction_amount: number
    payer_email: string
    /** Nome completo do pagador (obrigatório — exigência Mercado Pago / qualidade PIX). */
    payer_full_name: string
    /** CPF (11 dígitos) ou CNPJ (14), com ou sem máscara. */
    payer_document: string
    description?: string
    photo_purchase?: PhotoPurchaseDraftBody
    photo_purchase_group?: PhotoPurchaseGroupDraftBody
  },
  accessToken?: string | null,
): Promise<MercadoPagoPixPaymentResult> {
  const res = await fetch(`${API_BASE_URL}/api/checkout/mercadopago/pix-payment`, {
    method: "POST",
    headers: buildAuthHeaders(accessToken ?? null),
    body: JSON.stringify({
      transaction_amount: body.transaction_amount,
      payer_email: body.payer_email,
      payer_full_name: body.payer_full_name,
      payer_document: body.payer_document,
      ...(body.description ? { description: body.description } : {}),
      ...(body.photo_purchase ? { photo_purchase: body.photo_purchase } : {}),
      ...(body.photo_purchase_group ? { photo_purchase_group: body.photo_purchase_group } : {}),
    }),
  })
  if (!res.ok) {
    let msg = res.statusText
    try {
      const j = (await res.json()) as { detail?: string | string[] }
      const d = j.detail
      msg = Array.isArray(d) ? d.join(", ") : d || msg
    } catch {
      /* ignore */
    }
    throw new Error(msg)
  }
  return res.json() as Promise<MercadoPagoPixPaymentResult>
}

export interface StripePaymentIntentResult {
  client_secret: string
  payment_intent_id: string
  publishable_key: string
  checkout_session_id?: string
}

export async function createStripePaymentIntent(
  body: {
    transaction_amount: number
    payer_email?: string
    photo_purchase?: PhotoPurchaseDraftBody
    photo_purchase_group?: PhotoPurchaseGroupDraftBody
  },
  accessToken?: string | null,
): Promise<StripePaymentIntentResult> {
  const res = await fetch(`${API_BASE_URL}/api/checkout/stripe/payment-intent`, {
    method: "POST",
    headers: buildAuthHeaders(accessToken ?? null),
    body: JSON.stringify({
      transaction_amount: body.transaction_amount,
      ...(body.payer_email ? { payer_email: body.payer_email } : {}),
      ...(body.photo_purchase ? { photo_purchase: body.photo_purchase } : {}),
      ...(body.photo_purchase_group ? { photo_purchase_group: body.photo_purchase_group } : {}),
    }),
  })
  if (!res.ok) {
    let msg = res.statusText
    try {
      const j = (await res.json()) as { detail?: string | string[] }
      const d = j.detail
      msg = Array.isArray(d) ? d.join(", ") : d || msg
    } catch {
      /* ignore */
    }
    throw new Error(msg)
  }
  return res.json() as Promise<StripePaymentIntentResult>
}

export async function createMercadoPagoCardPayment(body: {
  token: string
  issuer_id: string
  payment_method_id: string
  installments: number
  transaction_amount: number
  payer_email: string
}): Promise<{ payment_id: number; status: string }> {
  const res = await fetch(`${API_BASE_URL}/api/checkout/mercadopago/card-payment`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  })
  if (!res.ok) {
    let msg = res.statusText
    try {
      const j = (await res.json()) as { detail?: string | string[] }
      const d = j.detail
      msg = Array.isArray(d) ? d.join(", ") : d || msg
    } catch {
      /* ignore */
    }
    throw new Error(msg)
  }
  return res.json() as Promise<{ payment_id: number; status: string }>
}

export async function getPublicPaymentConfig(): Promise<PublicCheckoutConfig> {
  const res = await fetch(`${API_BASE_URL}/api/checkout/payment-config`, {
    method: "GET",
    headers: { "Content-Type": "application/json" },
    cache: "no-store",
  })
  if (!res.ok) {
    let msg = res.statusText
    try {
      const j = (await res.json()) as { detail?: string }
      msg = j.detail || msg
    } catch {
      /* ignore */
    }
    throw new Error(msg)
  }
  return res.json() as Promise<PublicCheckoutConfig>
}

export type PhotoCheckoutSessionPollResult = {
  status: string
  order_id?: string
  order_ids?: string[]
  access_token?: string
  refresh_token?: string
  is_new_user?: boolean
  user?: { id: string; email: string; role: string; plan?: string | null; slug?: string | null }
  error?: string
}

export async function pollPhotoCheckoutSession(sessionId: string): Promise<PhotoCheckoutSessionPollResult> {
  const res = await fetch(`${API_BASE_URL}/api/checkout/photo-sessions/${sessionId}/poll`, {
    method: "GET",
    headers: { "Content-Type": "application/json" },
    cache: "no-store",
  })
  if (!res.ok) {
    let msg = res.statusText
    try {
      const j = (await res.json()) as { detail?: string }
      msg = (typeof j.detail === "string" && j.detail) || msg
    } catch {
      /* ignore */
    }
    throw new Error(msg)
  }
  return res.json() as Promise<PhotoCheckoutSessionPollResult>
}

/** Mesmo contrato que `pollPhotoCheckoutSession`, mas localiza a sessão pelo id do pagamento MP (fallback no cliente). */
export async function pollPhotoCheckoutSessionByMercadoPagoPayment(
  paymentId: number,
): Promise<PhotoCheckoutSessionPollResult> {
  const res = await fetch(
    `${API_BASE_URL}/api/checkout/mercadopago/payments/${encodeURIComponent(String(paymentId))}/session-poll`,
    {
      method: "GET",
      headers: { "Content-Type": "application/json" },
      cache: "no-store",
    },
  )
  if (!res.ok) {
    let msg = res.statusText
    try {
      const j = (await res.json()) as { detail?: string }
      msg = (typeof j.detail === "string" && j.detail) || msg
    } catch {
      /* ignore */
    }
    throw new Error(msg)
  }
  return res.json() as Promise<PhotoCheckoutSessionPollResult>
}
