"use client"

import { useCallback, useEffect, useRef } from "react"
import { CardPayment, initMercadoPago } from "@mercadopago/sdk-react"
import { createMercadoPagoCardPayment } from "@/lib/api/checkout"
import { toast } from "@/lib/utils/toast"
import { translateMercadoPagoUserMessage } from "@/lib/mercadopago-user-messages"

function isValidEmail(s: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.trim())
}

/** Valores muito baixos fazem o Card Brick falhar com painel genérico «Ocorreu um erro»; o MP costuma exigir ≥ ~R$ 1,00. */
const MERCADOPAGO_CARD_MIN_BRL = 1

function formatBrl(amount: number): string {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(amount)
}

export function MercadoPagoCardCheckout({
  total,
  payerEmail,
  publicKey,
  onPaymentComplete,
}: {
  total: number
  publicKey: string
  payerEmail: string
  onPaymentComplete: (detail: { mercadoPagoPaymentId: number }) => void
}) {
  const initRef = useRef<string | null>(null)

  useEffect(() => {
    if (!publicKey.trim()) return
    if (initRef.current === publicKey) return
    initMercadoPago(publicKey.trim(), { locale: "pt-BR" })
    initRef.current = publicKey
  }, [publicKey])

  const handleBrickError = useCallback((e: { type: string; cause: string; message: string }) => {
    const raw = [e.message, e.cause].filter(Boolean).join(" — ")
    const description = translateMercadoPagoUserMessage(raw)
    toast.error("Mercado Pago", { description, duration: 9000 })
  }, [])

  const handleSubmit = useCallback(
    async (formData: {
      token: string
      issuer_id?: string | number
      payment_method_id: string
      installments: number
      transaction_amount: number
      payer?: { email?: string }
    }) => {
      try {
        const res = await createMercadoPagoCardPayment({
          token: formData.token,
          issuer_id: String(formData.issuer_id ?? ""),
          payment_method_id: formData.payment_method_id,
          installments: formData.installments,
          transaction_amount: formData.transaction_amount,
          payer_email: formData.payer?.email?.trim() || payerEmail.trim(),
        })
        toast.success("Pagamento enviado ao Mercado Pago")
        onPaymentComplete({ mercadoPagoPaymentId: res.payment_id })
      } catch (e) {
        const msg = e instanceof Error ? e.message : "Erro ao pagar"
        toast.error("Cartão Mercado Pago", {
          description: translateMercadoPagoUserMessage(msg),
          duration: 9000,
        })
        throw e
      }
    },
    [onPaymentComplete, payerEmail],
  )

  if (!publicKey.trim()) {
    return (
      <p className="text-sm text-muted-foreground">
        Falta a chave pública do Mercado Pago (Gateways → Mercado Pago).
      </p>
    )
  }

  if (!isValidEmail(payerEmail)) {
    return (
      <p className="text-sm text-muted-foreground">
        Indique um email válido para usar o pagamento com cartão Mercado Pago.
      </p>
    )
  }

  const amount = Number(total.toFixed(2))
  if (amount > 0 && amount < MERCADOPAGO_CARD_MIN_BRL) {
    return (
      <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-3 text-sm text-amber-950 dark:bg-amber-950/30 dark:text-amber-50">
        <p className="leading-relaxed">
          O valor do pedido ({formatBrl(amount)}) é baixo demais para pagamento com cartão. O mínimo é{" "}
          {formatBrl(MERCADOPAGO_CARD_MIN_BRL)}. Pode aumentar o pedido ou escolher{" "}
          <strong className="text-foreground">PIX</strong>.
        </p>
      </div>
    )
  }

  return (
    <div className="min-w-0 w-full max-w-full [&_.mp-checkout-bricks]:max-w-full">
      <CardPayment
        locale="pt-BR"
        initialization={{
          amount: amount,
          payer: { email: payerEmail.trim() },
        }}
        onSubmit={handleSubmit}
        onError={handleBrickError}
      />
    </div>
  )
}
