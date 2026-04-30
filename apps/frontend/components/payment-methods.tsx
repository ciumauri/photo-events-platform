"use client"

import { useState, useEffect, useCallback, useMemo } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Separator } from "@/components/ui/separator"
import { CreditCard, QrCode, Copy, Check, Loader2, AlertCircle } from "lucide-react"
import {
  getPublicPaymentConfig,
  createMercadoPagoPixPayment,
  pollPhotoCheckoutSession,
  pollPhotoCheckoutSessionByMercadoPagoPayment,
  type PublicCheckoutConfig,
  type MercadoPagoPixPaymentResult,
  type PhotoPurchaseDraftBody,
  type PhotoCheckoutSessionPollResult,
} from "@/lib/api/checkout"
import { toast } from "@/lib/utils/toast"
import type { PaymentMethod } from "@/lib/api/orders"

/** Passado ao concluir o pedido; o backend confirma pagamento com MP/Stripe antes de gravar. */
export type PaymentCompletePayload = {
  method: PaymentMethod
  /** Pagamento MP (PIX após aprovar no banco, ou cartão com Brick) */
  mercadoPagoPaymentId?: number
  /** Após sucesso com Stripe (PaymentElement) */
  stripePaymentIntentId?: string
}
import { StripeCardCheckout } from "@/components/stripe-card-checkout"
import { MercadoPagoCardCheckout } from "@/components/mercadopago-card-checkout"

function isValidEmail(s: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.trim())
}

interface PaymentMethodsProps {
  total: number
  onPaymentComplete: (payload: PaymentCompletePayload) => void
  isProcessing?: boolean
  /** Email do pagador (login ou convidado). Se omitido, não se tenta gerar PIX MP automaticamente (ex.: página de planos). */
  payerEmail?: string
  /**
   * Carrinho de compra de fotos: o backend cria `checkout_session` e, após o pagamento (webhook),
   * o polling conclui com `onCheckoutSessionFulfilled` — sem depender só de «Concluir pedido».
   */
  photoPurchaseDraft?: {
    albumId: string
    items: { photo_id: string; price: number }[]
  }
  accessToken?: string | null
  onCheckoutSessionFulfilled?: (result: PhotoCheckoutSessionPollResult) => void
}

export function PaymentMethods({
  total,
  onPaymentComplete,
  isProcessing: externalIsProcessing = false,
  payerEmail = "",
  photoPurchaseDraft,
  accessToken = null,
  onCheckoutSessionFulfilled,
}: PaymentMethodsProps) {
  const debugCheckout = useMemo(() => {
    try {
      return typeof window !== "undefined" && localStorage.getItem("debug_checkout") === "1"
    } catch {
      return false
    }
  }, [])

  const [config, setConfig] = useState<PublicCheckoutConfig | null>(null)
  const [configError, setConfigError] = useState<string | null>(null)
  const [configLoading, setConfigLoading] = useState(true)
  const [method, setMethod] = useState<PaymentMethod>("pix")
  const [isProcessing, setIsProcessing] = useState(false)
  const [pixCopied, setPixCopied] = useState(false)

  const [debouncedEmail, setDebouncedEmail] = useState("")
  useEffect(() => {
    const t = setTimeout(() => setDebouncedEmail((payerEmail || "").trim()), 450)
    return () => clearTimeout(t)
  }, [payerEmail])

  const [mpPix, setMpPix] = useState<MercadoPagoPixPaymentResult | null>(null)
  const [mpPixLoading, setMpPixLoading] = useState(false)
  const [mpPixError, setMpPixError] = useState<string | null>(null)
  type CheckoutPollTarget =
    | { kind: "session"; id: string }
    | { kind: "mp_payment"; paymentId: number }
  const [checkoutPollTarget, setCheckoutPollTarget] = useState<CheckoutPollTarget | null>(null)
  const [mpPixKey, setMpPixKey] = useState<string | null>(null)

  const isProcessingPayment = externalIsProcessing || isProcessing

  const loadConfig = useCallback(async () => {
    setConfigLoading(true)
    setConfigError(null)
    try {
      const c = await getPublicPaymentConfig()
      setConfig(c)
      if (c.pix.enabled && !c.card.enabled) setMethod("pix")
      else if (!c.pix.enabled && c.card.enabled) setMethod("card")
      else if (c.pix.enabled) setMethod("pix")
      else if (c.card.enabled) setMethod("card")
    } catch (e) {
      setConfigError(e instanceof Error ? e.message : "Falha ao carregar meios de pagamento")
      toast.error("Não foi possível carregar a configuração de pagamento", {
        description: e instanceof Error ? e.message : undefined,
      })
    } finally {
      setConfigLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadConfig()
  }, [loadConfig])

  useEffect(() => {
    setCheckoutPollTarget(null)
  }, [method])

  useEffect(() => {
    if (!onCheckoutSessionFulfilled || !checkoutPollTarget) return
    const target = checkoutPollTarget
    let cancelled = false
    let alreadyDone = false
    if (debugCheckout) {
      console.debug("[checkout] poll start", target)
    }
    const run = () => {
      if (cancelled || alreadyDone) return
      void (async () => {
        try {
          if (debugCheckout) console.debug("[checkout] poll tick", target)
          const p =
            target.kind === "session"
              ? await pollPhotoCheckoutSession(target.id)
              : await pollPhotoCheckoutSessionByMercadoPagoPayment(target.paymentId)
          if (debugCheckout) console.debug("[checkout] poll result", p)
          if (cancelled || alreadyDone) return
          if (p.status === "FULFILLED" && p.order_id) {
            alreadyDone = true
            if (debugCheckout) console.debug("[checkout] poll fulfilled", { target, order_id: p.order_id })
            onCheckoutSessionFulfilled(p)
            setCheckoutPollTarget(null)
          }
        } catch (e) {
          if (debugCheckout) {
            console.warn("[checkout] poll request failed (nova tentativa no próximo intervalo)", e)
          }
        }
      })()
    }
    void run()
    const id = window.setInterval(() => void run(), 2500)
    return () => {
      cancelled = true
      window.clearInterval(id)
    }
  }, [checkoutPollTarget, onCheckoutSessionFulfilled, debugCheckout])

  const useMercadoPagoPix =
    config?.pix.enabled &&
    config.pix.provider === "mercado_pago" &&
    method === "pix" &&
    total > 0

  const canRequestMpPix = useMercadoPagoPix && isValidEmail(debouncedEmail)

  const fetchMpPix = useCallback(async () => {
    if (!canRequestMpPix) {
      setMpPix(null)
      setMpPixError(null)
      setMpPixKey(null)
      if (onCheckoutSessionFulfilled) setCheckoutPollTarget(null)
      return
    }
    let photoPurchase: PhotoPurchaseDraftBody | undefined
    if (photoPurchaseDraft && photoPurchaseDraft.items.length > 0) {
      photoPurchase = {
        album_id: photoPurchaseDraft.albumId,
        items: photoPurchaseDraft.items,
      }
    }
    const key = JSON.stringify({
      e: debouncedEmail.trim().toLowerCase(),
      t: Number(total.toFixed(2)),
      a: photoPurchase?.album_id || null,
      i: photoPurchase?.items || [],
    })
    if (mpPixKey && mpPixKey === key && mpPix?.payment_id) {
      // Dedupe: não voltar a chamar o MP, mas reactivar o poll (UUID da sessão ou id MP).
      if (onCheckoutSessionFulfilled) {
        if (mpPix.checkout_session_id) {
          setCheckoutPollTarget({ kind: "session", id: String(mpPix.checkout_session_id) })
        } else {
          setCheckoutPollTarget({ kind: "mp_payment", paymentId: mpPix.payment_id })
        }
      }
      return
    }
    if (onCheckoutSessionFulfilled) setCheckoutPollTarget(null)
    setMpPixLoading(true)
    setMpPixError(null)
    try {
      if (debugCheckout) {
        console.debug("[checkout] mp pix create", {
          email: debouncedEmail.trim().toLowerCase(),
          total: Number(total.toFixed(2)),
          hasPhotoPurchase: !!photoPurchase,
        })
      }
      const data = await createMercadoPagoPixPayment(
        {
          transaction_amount: Number(total.toFixed(2)),
          payer_email: debouncedEmail,
          description: "Compra de fotos — Registraaê",
          ...(photoPurchase ? { photo_purchase: photoPurchase } : {}),
        },
        accessToken,
      )
      if (debugCheckout) console.debug("[checkout] mp pix created", data)
      setMpPix(data)
      setMpPixKey(key)
      if (onCheckoutSessionFulfilled) {
        if (data.checkout_session_id) {
          setCheckoutPollTarget({ kind: "session", id: String(data.checkout_session_id) })
        } else if (data.payment_id != null) {
          setCheckoutPollTarget({ kind: "mp_payment", paymentId: data.payment_id })
        } else {
          setCheckoutPollTarget(null)
        }
      } else {
        setCheckoutPollTarget(null)
      }
      if (!data.qr_code_base64 && !data.qr_code) {
        setMpPixError("O Mercado Pago não devolveu QR nesta resposta; verifique credenciais e modo teste/produção.")
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Erro ao criar PIX"
      setMpPix(null)
      setCheckoutPollTarget(null)
      setMpPixError(msg)
      toast.error("Não foi possível gerar o PIX", { description: msg })
    } finally {
      setMpPixLoading(false)
    }
  }, [
    canRequestMpPix,
    debouncedEmail,
    total,
    photoPurchaseDraft,
    onCheckoutSessionFulfilled,
    accessToken,
    mpPixKey,
    mpPix?.payment_id,
    mpPix?.checkout_session_id,
    debugCheckout,
  ])

  useEffect(() => {
    void fetchMpPix()
  }, [fetchMpPix])

  const stripePhotoPurchaseBody = useMemo((): PhotoPurchaseDraftBody | null => {
    if (!photoPurchaseDraft || !onCheckoutSessionFulfilled) return null
    if (photoPurchaseDraft.items.length === 0) return null
    const b: PhotoPurchaseDraftBody = {
      album_id: photoPurchaseDraft.albumId,
      items: photoPurchaseDraft.items,
    }
    return b
  }, [photoPurchaseDraft, onCheckoutSessionFulfilled])

  const onStripeSessionReady = useCallback(
    (id: string | null) => {
      if (onCheckoutSessionFulfilled) {
        setCheckoutPollTarget(id ? { kind: "session", id } : null)
      }
    },
    [onCheckoutSessionFulfilled],
  )

  const qrImageSrc = useMemo(() => {
    const b64 = mpPix?.qr_code_base64?.trim()
    if (!b64) return null
    if (b64.startsWith("data:")) return b64
    return `data:image/png;base64,${b64}`
  }, [mpPix?.qr_code_base64])

  const copyPixValue = mpPix?.qr_code || ""

  const handleCopyPix = () => {
    if (!copyPixValue) return
    navigator.clipboard.writeText(copyPixValue)
    setPixCopied(true)
    setTimeout(() => setPixCopied(false), 2000)
  }

  const handlePixPayment = async () => {
    if (!config?.pix.enabled) return
    if (config.pix.provider !== "mercado_pago") {
      toast.error(
        "A confirmação automática do PIX neste fornecedor não está disponível. " +
          "Defina o PIX no Mercado Pago em Admin (Encaminhamento) ou pague com cartão.",
      )
      return
    }
    if (!mpPix?.payment_id) {
      toast.error("Indique um email válido e aguarde o QR PIX; depois pague no banco e conclua aqui.")
      return
    }
    setIsProcessing(true)
    try {
      await onPaymentComplete({ method: "pix", mercadoPagoPaymentId: mpPix.payment_id })
    } finally {
      setIsProcessing(false)
    }
  }

  if (configLoading) {
    return (
      <div className="flex min-h-[200px] items-center justify-center py-8">
        <Loader2 className="h-10 w-10 animate-spin text-brand" />
      </div>
    )
  }

  if (configError || !config) {
    return (
      <Card className="border-destructive/40 bg-destructive/5">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <AlertCircle className="h-5 w-5" />
            Pagamento indisponível
          </CardTitle>
          <CardDescription>{configError ?? "Tente novamente mais tarde."}</CardDescription>
        </CardHeader>
        <CardContent>
          <Button type="button" variant="outline" onClick={() => void loadConfig()}>
            Tentar de novo
          </Button>
        </CardContent>
      </Card>
    )
  }

  if (!config.pix.enabled && !config.card.enabled) {
    return (
      <Card className="border-destructive/40">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <AlertCircle className="h-5 w-5 text-destructive" />
            Nenhum meio de pagamento activo
          </CardTitle>
          <CardDescription>
            O administrador tem de definir, em Gateways → Encaminhamento, qual gateway trata o PIX e qual
            trata o cartão (pode ser o mesmo em ambos, ou trocar: por exemplo PIX no Mercado Pago e cartão
            no Stripe). Configure também as chaves nessa aba.
          </CardDescription>
        </CardHeader>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      <Card className="border-border bg-card">
        <CardHeader>
          <CardTitle>Forma de pagamento</CardTitle>
          <CardDescription>
            Escolha o método. O processamento fica a cargo de cada gateway, conforme definido no painel
            (PIX e cartão podem ser roteados para fornecedores diferentes).
          </CardDescription>
        </CardHeader>
        <CardContent>
          {config.pix.enabled && config.card.enabled ? (
            <RadioGroup
              value={method}
              onValueChange={(v) => setMethod(v as PaymentMethod)}
              className="grid gap-4 sm:grid-cols-2"
            >
              <div>
                <RadioGroupItem value="pix" id="pix" className="peer sr-only" />
                <Label
                  htmlFor="pix"
                  className="flex cursor-pointer flex-col items-center justify-between rounded-lg border-2 border-border bg-secondary/50 p-4 transition-colors hover:bg-secondary peer-data-[state=checked]:border-brand peer-data-[state=checked]:bg-brand/10"
                >
                  <QrCode className="mb-3 h-8 w-8 text-brand" />
                  <span className="font-medium">PIX</span>
                  <span className="text-center text-xs text-muted-foreground">
                    {config.pix.display_name}
                  </span>
                </Label>
              </div>
              <div>
                <RadioGroupItem value="card" id="card" className="peer sr-only" />
                <Label
                  htmlFor="card"
                  className="flex cursor-pointer flex-col items-center justify-between rounded-lg border-2 border-border bg-secondary/50 p-4 transition-colors hover:bg-secondary peer-data-[state=checked]:border-brand peer-data-[state=checked]:bg-brand/10"
                >
                  <CreditCard className="mb-3 h-8 w-8 text-brand" />
                  <span className="font-medium">Cartão</span>
                  <span className="text-center text-xs text-muted-foreground">
                    {config.card.display_name}
                  </span>
                </Label>
              </div>
            </RadioGroup>
          ) : config.pix.enabled ? (
            <div className="rounded-lg border border-border p-4 text-sm">
              <p className="font-medium">PIX</p>
              <p className="text-xs text-muted-foreground mt-1">Processado por {config.pix.display_name}</p>
            </div>
          ) : (
            <div className="rounded-lg border border-border p-4 text-sm">
              <p className="font-medium">Cartão</p>
              <p className="text-xs text-muted-foreground mt-1">Processado por {config.card.display_name}</p>
            </div>
          )}
        </CardContent>
      </Card>

      {method === "pix" && config.pix.enabled ? (
        <Card className="border-border bg-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <QrCode className="h-5 w-5 text-brand" />
              Pagamento via PIX
            </CardTitle>
            <CardDescription>
              {config.pix.provider === "mercado_pago" ? (
                <>
                  Mercado Pago gera o QR e o código copia e cola em tempo real. Use o email indicado no
                  checkout (obrigatório para o pagador).
                </>
              ) : config.pix.provider === "stripe" ? (
                <>PIX via Stripe no Brasil requer integração dedicada; neste fluxo use Mercado Pago no encaminhamento ou pague com cartão.</>
              ) : (
                <>Configure o PIX no painel admin.</>
              )}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {config.pix.provider === "mercado_pago" ? (
              <>
                {!isValidEmail(debouncedEmail) ? (
                  <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm text-amber-200/90">
                    Indique um <strong className="text-foreground">email válido</strong> (área de contacto acima ou
                    conta com sessão iniciada) para gerar o PIX no Mercado Pago.
                  </div>
                ) : null}

                {mpPixLoading ? (
                  <div className="flex flex-col items-center justify-center gap-3 py-10">
                    <Loader2 className="h-10 w-10 animate-spin text-brand" />
                    <p className="text-sm text-muted-foreground">A gerar PIX no Mercado Pago…</p>
                  </div>
                ) : mpPixError ? (
                  <div className="space-y-3 rounded-lg border border-destructive/40 bg-destructive/10 p-4">
                    <p className="text-sm">{mpPixError}</p>
                    <Button type="button" variant="outline" size="sm" onClick={() => void fetchMpPix()}>
                      Tentar novamente
                    </Button>
                  </div>
                ) : qrImageSrc ? (
                  <div className="flex flex-col items-center gap-4">
                    <div className="flex h-52 w-52 items-center justify-center overflow-hidden rounded-lg border border-border bg-white p-2">
                      {/* eslint-disable-next-line @next/next/no-img-element -- data URL do Mercado Pago */}
                      <img src={qrImageSrc} alt="QR Code PIX Mercado Pago" className="max-h-full max-w-full object-contain" />
                    </div>
                    {mpPix?.payment_id ? (
                      <p className="text-xs text-muted-foreground font-mono">Pagamento MP #{mpPix.payment_id}</p>
                    ) : null}
                  </div>
                ) : (
                  <p className="text-center text-sm text-muted-foreground py-8">
                    Sem dados de QR ainda. Confirme o valor e o email.
                  </p>
                )}

                {copyPixValue ? (
                  <div className="space-y-2">
                    <Label>PIX copia e cola</Label>
                    <div className="flex gap-2">
                      <Input value={copyPixValue} readOnly className="bg-secondary font-mono text-[11px] sm:text-xs" />
                      <Button type="button" variant="outline" size="icon" onClick={handleCopyPix}>
                        {pixCopied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                      </Button>
                    </div>
                  </div>
                ) : null}
              </>
            ) : (
              <div className="mx-auto flex aspect-square w-48 items-center justify-center rounded-lg border-2 border-dashed border-border bg-muted/30 p-4">
                <span className="text-center text-xs text-muted-foreground">
                  QR PIX não disponível para este gateway neste ecrã.
                </span>
              </div>
            )}

            <Separator />
            <div className="space-y-2">
              <p className="text-xs text-muted-foreground">
                O PIX é pago no app do banco. O botão abaixo <strong>não cobra nada</strong> — só conclui o pedido na
                loja depois que você pagar.
              </p>
              <Button
                className="w-full"
                variant="outline"
                size="md"
                onClick={handlePixPayment}
                disabled={isProcessingPayment || (config.pix.provider === "mercado_pago" && !!mpPixLoading)}
              >
                {isProcessingPayment ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    A processar…
                  </>
                ) : (
                  <>Concluir pedido</>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {method === "card" && config.card.enabled ? (
        <Card className="border-border bg-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CreditCard className="h-5 w-5 text-brand" />
              Cartão
            </CardTitle>
            <CardDescription>
              Pagamento seguro por {config.card.display_name}. Os dados do cartão são tratados apenas pelo gateway (Stripe
              Elements ou Brick Mercado Pago), não pela Registraaê.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {!isValidEmail(debouncedEmail) ? (
              <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm text-amber-200/90">
                Indique um <strong className="text-foreground">email válido</strong> para carregar o formulário de cartão.
              </div>
            ) : null}

            {config.card.provider === "stripe" ? (
              <StripeCardCheckout
                total={total}
                payerEmail={debouncedEmail}
                onPaymentComplete={({ stripePaymentIntentId }) =>
                  void onPaymentComplete({ method: "card", stripePaymentIntentId })
                }
                photoPurchase={stripePhotoPurchaseBody}
                accessToken={accessToken}
                onCheckoutSessionReady={onCheckoutSessionFulfilled ? onStripeSessionReady : undefined}
              />
            ) : config.card.provider === "mercado_pago" ? (
              <MercadoPagoCardCheckout
                total={total}
                payerEmail={debouncedEmail}
                publicKey={config.mercado_pago.public_key}
                onPaymentComplete={({ mercadoPagoPaymentId }) =>
                  void onPaymentComplete({ method: "card", mercadoPagoPaymentId })
                }
              />
            ) : (
              <p className="text-sm text-muted-foreground">
                Configure o cartão para Stripe ou Mercado Pago em Gateways → Encaminhamento.
              </p>
            )}
          </CardContent>
        </Card>
      ) : null}
    </div>
  )
}
