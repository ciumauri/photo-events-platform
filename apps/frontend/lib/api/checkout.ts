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
