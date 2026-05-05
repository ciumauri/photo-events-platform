"use client"

import { useEffect, useMemo, useState } from "react"
import { loadStripe } from "@stripe/stripe-js"
import { Elements, PaymentElement, useStripe, useElements } from "@stripe/react-stripe-js"
import { Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { createStripePaymentIntent, type PhotoPurchaseDraftBody, type PhotoPurchaseGroupDraftBody } from "@/lib/api/checkout"
import { toast } from "@/lib/utils/toast"

function isValidEmail(s: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.trim())
}

function StripeConfirmButton({ onSuccess }: { onSuccess: (paymentIntentId: string | null) => void }) {
  const stripe = useStripe()
  const elements = useElements()
  const [busy, setBusy] = useState(false)

  const handlePay = async () => {
    if (!stripe || !elements) return
    setBusy(true)
    const { error, paymentIntent } = await stripe.confirmPayment({
      elements,
      redirect: "if_required",
    })
    setBusy(false)
    if (error) {
      toast.error(error.message || "Pagamento recusado")
      return
    }
    const st = paymentIntent?.status
    if (st === "succeeded" || st === "processing" || st === "requires_capture") {
      toast.success("Pagamento autorizado")
      onSuccess(paymentIntent?.id ?? null)
      return
    }
    toast.error(`Estado do pagamento: ${st ?? "desconhecido"}`)
  }

  return (
    <Button className="w-full" size="lg" type="button" disabled={!stripe || busy} onClick={() => void handlePay()}>
      {busy ? (
        <>
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          A processar...
        </>
      ) : (
        "Pagar com cartão"
      )}
    </Button>
  )
}

export function StripeCardCheckout({
  total,
  payerEmail,
  payerDocument,
  onPaymentComplete,
  /** Carrinho: associa PaymentIntent a sessão no servidor (webhook + poll). */
  photoPurchase,
  photoPurchaseGroup,
  accessToken,
  onCheckoutSessionReady,
}: {
  total: number
  payerEmail: string
  /** CPF/CNPJ só dígitos — opcional; grava hash na sessão multi-álbum no backend. */
  payerDocument?: string
  onPaymentComplete: (detail: { stripePaymentIntentId: string }) => void
  photoPurchase?: PhotoPurchaseDraftBody | null
  photoPurchaseGroup?: PhotoPurchaseGroupDraftBody | null
  accessToken?: string | null
  onCheckoutSessionReady?: (checkoutSessionId: string | null) => void
}) {
  const [clientSecret, setClientSecret] = useState<string | null>(null)
  const [publishableKey, setPublishableKey] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!isValidEmail(payerEmail) || total <= 0) {
      setLoading(false)
      setClientSecret(null)
      setPublishableKey(null)
      setError(null)
      return
    }
    let cancelled = false
    setLoading(true)
    setError(null)
    onCheckoutSessionReady?.(null)
    const body: {
      transaction_amount: number
      payer_email: string
      payer_document?: string
      photo_purchase?: PhotoPurchaseDraftBody
      photo_purchase_group?: PhotoPurchaseGroupDraftBody
    } = {
      transaction_amount: Number(total.toFixed(2)),
      payer_email: payerEmail.trim(),
    }
    if (photoPurchaseGroup && photoPurchaseGroup.items.length > 0 && payerDocument) {
      body.payer_document = payerDocument
    }
    if (photoPurchase && photoPurchase.items.length > 0) {
      body.photo_purchase = photoPurchase
    }
    if (photoPurchaseGroup && photoPurchaseGroup.items.length > 0) {
      body.photo_purchase_group = photoPurchaseGroup
    }
    void createStripePaymentIntent(body, accessToken ?? null)
      .then((res) => {
        if (cancelled) return
        onCheckoutSessionReady?.(res.checkout_session_id ? String(res.checkout_session_id) : null)
        setClientSecret(res.client_secret)
        setPublishableKey(res.publishable_key)
      })
      .catch((e) => {
        if (cancelled) return
        const msg = e instanceof Error ? e.message : "Erro ao criar pagamento"
        setError(msg)
        toast.error("Stripe", { description: msg })
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [total, payerEmail, payerDocument, photoPurchase, photoPurchaseGroup, accessToken, onCheckoutSessionReady])

  const stripePromise = useMemo(
    () => (publishableKey ? loadStripe(publishableKey) : null),
    [publishableKey],
  )

  if (loading) {
    return (
      <div className="flex justify-center py-10">
        <Loader2 className="h-10 w-10 animate-spin text-brand" />
      </div>
    )
  }

  if (error) {
    return <p className="text-sm text-destructive">{error}</p>
  }

  if (!isValidEmail(payerEmail)) {
    return (
      <p className="text-sm text-muted-foreground">
        Indique um email válido para carregar o formulário seguro da Stripe.
      </p>
    )
  }

  if (!clientSecret || !stripePromise) {
    return (
      <p className="text-sm text-muted-foreground">
        Não foi possível inicializar o Stripe. Verifique as chaves no painel Gateways.
      </p>
    )
  }

  return (
    <Elements
      stripe={stripePromise}
      options={{
        clientSecret,
        appearance: { theme: "night", variables: { colorPrimary: "#ea580c" } },
        locale: "pt-BR",
      }}
    >
      <div className="min-w-0 w-full max-w-full space-y-4">
        <div className="min-w-0 w-full">
          <PaymentElement />
        </div>
        <StripeConfirmButton
          onSuccess={(id) => {
            if (id) onPaymentComplete({ stripePaymentIntentId: id })
            else toast.error("Falta o identificador do pagamento; tente novamente.")
          }}
        />
      </div>
    </Elements>
  )
}
