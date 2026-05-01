"use client"

import { useEffect, useRef } from "react"
import { CardPayment, initMercadoPago } from "@mercadopago/sdk-react"
import { createMercadoPagoCardPayment } from "@/lib/api/checkout"
import { toast } from "@/lib/utils/toast"

function isValidEmail(s: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.trim())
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

  return (
    <div className="min-w-0 w-full max-w-full [&_.mp-checkout-bricks]:max-w-full">
      <CardPayment
      locale="pt-BR"
      initialization={{
        amount: Number(total.toFixed(2)),
        payer: { email: payerEmail.trim() },
      }}
      onSubmit={async (formData) => {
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
          toast.error("Cartão Mercado Pago", { description: msg })
          throw e
        }
      }}
      onError={(e) => toast.error("Mercado Pago", { description: e.message || "Erro no formulário" })}
    />
    </div>
  )
}
