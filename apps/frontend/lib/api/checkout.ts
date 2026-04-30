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
}

/**
 * Cria pagamento PIX no Mercado Pago (QR + copia e cola). Requer PIX → MP no encaminhamento e access token.
 */
export async function createMercadoPagoPixPayment(body: {
  transaction_amount: number
  payer_email: string
  description?: string
}): Promise<MercadoPagoPixPaymentResult> {
  const res = await fetch(`${API_BASE_URL}/api/checkout/mercadopago/pix-payment`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      transaction_amount: body.transaction_amount,
      payer_email: body.payer_email,
      ...(body.description ? { description: body.description } : {}),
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
}

export async function createStripePaymentIntent(body: {
  transaction_amount: number
  payer_email?: string
}): Promise<StripePaymentIntentResult> {
  const res = await fetch(`${API_BASE_URL}/api/checkout/stripe/payment-intent`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      transaction_amount: body.transaction_amount,
      ...(body.payer_email ? { payer_email: body.payer_email } : {}),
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
