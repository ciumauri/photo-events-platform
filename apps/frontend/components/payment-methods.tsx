"use client"

import { useState, useEffect, useCallback, useMemo } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Separator } from "@/components/ui/separator"
import { CreditCard, QrCode, Copy, Check, Loader2, AlertCircle, Clock } from "lucide-react"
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
import { cn } from "@/lib/utils"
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { isValidCpfOrCnpjDigits } from "@/lib/br-documents"

function isValidEmail(s: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.trim())
}

function onlyDigits(s: string): string {
  return s.replace(/\D/g, "")
}

/** Máscara simples CPF/CNPJ enquanto digita. */
function maskCpfCnpjInput(raw: string): string {
  const d = onlyDigits(raw).slice(0, 14)
  if (d.length <= 11) {
    if (d.length <= 3) return d
    if (d.length <= 6) return `${d.slice(0, 3)}.${d.slice(3)}`
    if (d.length <= 9) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}`
    return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`
  }
  if (d.length <= 12) return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8)}`
  return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}`
}

interface PaymentMethodsProps {
  total: number
  onPaymentComplete: (payload: PaymentCompletePayload) => void
  isProcessing?: boolean
  /** Com sessão iniciada: email vem da conta; não mostramos campos de contacto no passo de pagamento. */
  isAuthenticated: boolean
  /** Email do utilizador logado (quando `isAuthenticated`). */
  authenticatedEmail?: string
  /** Convidado: email e nome (controlados pelo pai, ex. página /pagamento). */
  guestEmail?: string
  guestName?: string
  onGuestEmailChange?: (email: string) => void
  onGuestNameChange?: (name: string) => void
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
  isAuthenticated,
  authenticatedEmail = "",
  guestEmail = "",
  guestName = "",
  onGuestEmailChange,
  onGuestNameChange,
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
  /** `null` só quando um único meio está activo (já implícito); com PIX+cartão vem PIX por defeito após carregar a config. */
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethod | null>(null)
  const [isProcessing, setIsProcessing] = useState(false)
  const [pixCopied, setPixCopied] = useState(false)

  const effectivePayerEmail = useMemo(() => {
    if (isAuthenticated) return (authenticatedEmail || "").trim()
    return (guestEmail || "").trim()
  }, [isAuthenticated, authenticatedEmail, guestEmail])

  const [mpPix, setMpPix] = useState<MercadoPagoPixPaymentResult | null>(null)
  const [mpPixLoading, setMpPixLoading] = useState(false)
  const [mpPixError, setMpPixError] = useState<string | null>(null)
  type CheckoutPollTarget =
    | { kind: "session"; id: string }
    | { kind: "mp_payment"; paymentId: number }
  const [checkoutPollTarget, setCheckoutPollTarget] = useState<CheckoutPollTarget | null>(null)
  const [mpPixKey, setMpPixKey] = useState<string | null>(null)
  const [pixPayerName, setPixPayerName] = useState("")
  const [pixPayerDoc, setPixPayerDoc] = useState("")
  const [pixNotBrazilian, setPixNotBrazilian] = useState(false)
  /** Popup com QR ao gerar PIX; ao fechar, o recibo fica na página. */
  const [pixQrModalOpen, setPixQrModalOpen] = useState(false)

  const isProcessingPayment = externalIsProcessing || isProcessing

  const pixAmountLabel = useMemo(
    () =>
      new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(
        Number(total.toFixed(2)),
      ),
    [total],
  )

  const loadConfig = useCallback(async () => {
    setConfigLoading(true)
    setConfigError(null)
    try {
      const c = await getPublicPaymentConfig()
      setConfig(c)
      if (c.pix.enabled && c.card.enabled) setSelectedMethod("pix")
      else if (c.pix.enabled && !c.card.enabled) setSelectedMethod("pix")
      else if (!c.pix.enabled && c.card.enabled) setSelectedMethod("card")
      else setSelectedMethod(null)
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
  }, [selectedMethod])

  useEffect(() => {
    setMpPix(null)
    setMpPixKey(null)
    setMpPixError(null)
    setPixQrModalOpen(false)
    if (onCheckoutSessionFulfilled) setCheckoutPollTarget(null)
  }, [
    effectivePayerEmail,
    guestName,
    total,
    photoPurchaseDraft?.albumId,
    photoPurchaseDraft?.items?.length,
    onCheckoutSessionFulfilled,
  ])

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
    selectedMethod === "pix" &&
    total > 0

  const payerFullNameForPix = isAuthenticated ? pixPayerName.trim() : (guestName || "").trim()

  const requestMercadoPagoPix = useCallback(async () => {
    if (!useMercadoPagoPix || !isValidEmail(effectivePayerEmail)) {
      toast.error("Indique um email válido para o pagador.")
      return
    }
    const name = payerFullNameForPix
    const docDigits = onlyDigits(pixPayerDoc)
    if (name.length < 2) {
      toast.error("Informe o nome completo do pagador.")
      return
    }
    if (!isValidCpfOrCnpjDigits(docDigits)) {
      toast.error("CPF ou CNPJ inválido. Confira os dígitos verificadores.")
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
      e: effectivePayerEmail.toLowerCase(),
      t: Number(total.toFixed(2)),
      a: photoPurchase?.album_id || null,
      i: photoPurchase?.items || [],
      n: name,
      d: docDigits,
    })
    if (mpPixKey && mpPixKey === key && mpPix?.payment_id) {
      if (onCheckoutSessionFulfilled) {
        if (mpPix.checkout_session_id) {
          setCheckoutPollTarget({ kind: "session", id: String(mpPix.checkout_session_id) })
        } else {
          setCheckoutPollTarget({ kind: "mp_payment", paymentId: mpPix.payment_id })
        }
      }
      setPixQrModalOpen(true)
      return
    }
    if (onCheckoutSessionFulfilled) setCheckoutPollTarget(null)
    setMpPixLoading(true)
    setMpPixError(null)
    try {
      if (debugCheckout) {
        console.debug("[checkout] mp pix create", {
          email: effectivePayerEmail.toLowerCase(),
          total: Number(total.toFixed(2)),
          hasPhotoPurchase: !!photoPurchase,
          payerName: name,
        })
      }
      const data = await createMercadoPagoPixPayment(
        {
          transaction_amount: Number(total.toFixed(2)),
          payer_email: effectivePayerEmail,
          payer_full_name: name,
          payer_document: docDigits,
          description: "Compra de fotos — Registraaê",
          ...(photoPurchase
            ? {
                photo_purchase: {
                  ...photoPurchase,
                  ...(name ? { customer_name: name } : {}),
                },
              }
            : {}),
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
        setPixQrModalOpen(false)
      } else {
        setPixQrModalOpen(true)
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Erro ao criar PIX"
      setMpPix(null)
      setCheckoutPollTarget(null)
      setPixQrModalOpen(false)
      setMpPixError(msg)
      toast.error("Não foi possível gerar o PIX", { description: msg })
    } finally {
      setMpPixLoading(false)
    }
  }, [
    useMercadoPagoPix,
    effectivePayerEmail,
    payerFullNameForPix,
    total,
    photoPurchaseDraft,
    onCheckoutSessionFulfilled,
    accessToken,
    mpPixKey,
    mpPix?.payment_id,
    mpPix?.checkout_session_id,
    debugCheckout,
    pixPayerDoc,
  ])

  const stripePhotoPurchaseBody = useMemo((): PhotoPurchaseDraftBody | null => {
    if (!photoPurchaseDraft || !onCheckoutSessionFulfilled) return null
    if (photoPurchaseDraft.items.length === 0) return null
    const b: PhotoPurchaseDraftBody = {
      album_id: photoPurchaseDraft.albumId,
      items: photoPurchaseDraft.items,
    }
    const gn = (guestName || "").trim()
    if (gn) b.customer_name = gn
    return b
  }, [photoPurchaseDraft, onCheckoutSessionFulfilled, guestName])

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
      toast.error("Gere o código PIX e pague no banco; depois use «Concluir pedido» aqui.")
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

  const showPaymentDetails = selectedMethod !== null

  const hasPixReceipt =
    !!mpPix &&
    !!copyPixValue &&
    !mpPixError &&
    !mpPixLoading &&
    !!(mpPix.payment_id != null || mpPix.qr_code)

  return (
    <div className="w-full min-w-0 space-y-6">
      <Card className="min-w-0 border-border bg-card">
        <CardHeader className="min-w-0 space-y-2">
          <CardTitle className="text-lg font-semibold tracking-tight sm:text-xl md:text-2xl">
            Forma de pagamento
          </CardTitle>
          <CardDescription className="wrap-break-word">
            O PIX vem selecionado por padrão; selecione a opção Cartão para mudar. O processamento fica a cargo de
            cada gateway no painel (PIX e cartão podem ir a fornecedores diferentes).
          </CardDescription>
        </CardHeader>
        <CardContent className="min-w-0">
          {config.pix.enabled && config.card.enabled ? (
            <RadioGroup
              value={(selectedMethod ?? "pix") as PaymentMethod}
              onValueChange={(v) => setSelectedMethod(v as PaymentMethod)}
              className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4"
            >
              <div className="min-w-0">
                <RadioGroupItem value="pix" id="pix" className="sr-only" />
                <Label
                  htmlFor="pix"
                  className={cn(
                    "relative flex min-h-24 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 p-3 text-center transition-all sm:min-h-0 sm:justify-between sm:p-4",
                    (selectedMethod ?? "pix") === "pix"
                      ? "border-brand bg-brand/15 shadow-md ring-2 ring-brand/50 ring-offset-2 ring-offset-background"
                      : "border-border bg-secondary/40 opacity-90 hover:border-muted-foreground/30 hover:bg-secondary",
                  )}
                >
                  {(selectedMethod ?? "pix") === "pix" ? (
                    <span
                      className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-brand text-primary-foreground shadow-sm"
                      aria-hidden
                    >
                      <Check className="h-4 w-4" strokeWidth={2.5} />
                    </span>
                  ) : null}
                  <QrCode className="h-8 w-8 shrink-0 text-brand sm:mb-1" />
                  <span className="font-semibold">PIX</span>
                  <span className="line-clamp-2 wrap-break-word text-center text-xs text-muted-foreground">
                    {config.pix.display_name}
                  </span>
                </Label>
              </div>
              <div className="min-w-0">
                <RadioGroupItem value="card" id="card" className="sr-only" />
                <Label
                  htmlFor="card"
                  className={cn(
                    "relative flex min-h-24 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 p-3 text-center transition-all sm:min-h-0 sm:justify-between sm:p-4",
                    (selectedMethod ?? "pix") === "card"
                      ? "border-brand bg-brand/15 shadow-md ring-2 ring-brand/50 ring-offset-2 ring-offset-background"
                      : "border-border bg-secondary/40 opacity-90 hover:border-muted-foreground/30 hover:bg-secondary",
                  )}
                >
                  {(selectedMethod ?? "pix") === "card" ? (
                    <span
                      className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-brand text-primary-foreground shadow-sm"
                      aria-hidden
                    >
                      <Check className="h-4 w-4" strokeWidth={2.5} />
                    </span>
                  ) : null}
                  <CreditCard className="h-8 w-8 shrink-0 text-brand sm:mb-1" />
                  <span className="font-semibold">Cartão</span>
                  <span className="line-clamp-2 wrap-break-word text-center text-xs text-muted-foreground">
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

      {showPaymentDetails ? (
        <Card className="min-w-0 border-border bg-card">
          <CardHeader className="min-w-0 space-y-2">
            <CardTitle className="text-lg font-semibold tracking-tight sm:text-xl md:text-2xl">
              Dados do pagamento
            </CardTitle>
            <CardDescription className="wrap-break-word">
              Preencha uma vez para continuar. O email é usado pela plataforma e pelos gateways (Mercado Pago / Stripe).
            </CardDescription>
          </CardHeader>
          <CardContent className="min-w-0 space-y-4">
            {!isAuthenticated ? (
              <>
                <div className="space-y-2">
                  <Label htmlFor="checkout-guest-email">Email</Label>
                  <Input
                    id="checkout-guest-email"
                    type="email"
                    autoComplete="email"
                    placeholder="seu@email.com"
                    value={guestEmail}
                    onChange={(e) => onGuestEmailChange?.(e.target.value)}
                    className="bg-secondary"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="checkout-guest-name">Nome completo</Label>
                  <Input
                    id="checkout-guest-name"
                    autoComplete="name"
                    placeholder="Como no documento"
                    value={guestName}
                    onChange={(e) => onGuestNameChange?.(e.target.value)}
                    className="bg-secondary"
                  />
                </div>
              </>
            ) : (
              <p className="wrap-break-word text-sm text-muted-foreground">
                Conta:{" "}
                <span className="font-medium text-foreground">{authenticatedEmail || "—"}</span>
              </p>
            )}
          </CardContent>
        </Card>
      ) : null}

      {selectedMethod === "pix" && config.pix.enabled ? (
        <Card className="min-w-0 border-border bg-card">
          <CardHeader className="min-w-0 space-y-2">
            <CardTitle className="flex flex-wrap items-center gap-2 text-lg font-semibold tracking-tight sm:text-xl md:text-2xl">
              <QrCode className="h-5 w-5 shrink-0 text-brand" />
              Pagamento via PIX
            </CardTitle>
            <CardDescription className="wrap-break-word">
              {config.pix.provider === "mercado_pago" ? (
                <>
                  {isAuthenticated
                    ? "Informe o nome como no documento e o CPF ou CNPJ (exigência Mercado Pago). Depois, gere o código PIX — o QR e o copia e cola aparecem no passo seguinte."
                    : "Informe o CPF ou CNPJ do pagador (exigência Mercado Pago). O nome completo está no passo anterior. Depois, gere o código PIX."}
                </>
              ) : config.pix.provider === "stripe" ? (
                <>PIX via Stripe no Brasil requer integração dedicada; neste fluxo use Mercado Pago no encaminhamento ou pague com cartão.</>
              ) : (
                <>Configure o PIX no painel admin.</>
              )}
            </CardDescription>
          </CardHeader>
          <CardContent className="min-w-0 space-y-4">
            {config.pix.provider === "mercado_pago" ? (
              <>
                {useMercadoPagoPix && !(mpPix?.payment_id && copyPixValue && !mpPixError && !mpPixLoading) ? (
                  <div className="min-w-0 space-y-4 rounded-lg border border-border bg-secondary/30 p-3 sm:p-4">
                    {isAuthenticated ? (
                      <div className="space-y-2">
                        <Label htmlFor="pix-payer-name">Nome completo do pagador</Label>
                        <Input
                          id="pix-payer-name"
                          value={pixPayerName}
                          onChange={(e) => setPixPayerName(e.target.value)}
                          placeholder="Como no documento"
                          className="bg-secondary"
                          autoComplete="name"
                        />
                      </div>
                    ) : null}
                    <div className="space-y-2">
                      <Label htmlFor="pix-payer-doc">CPF ou CNPJ</Label>
                      <Input
                        id="pix-payer-doc"
                        type="tel"
                        name="payer-document"
                        value={pixPayerDoc}
                        onChange={(e) => setPixPayerDoc(maskCpfCnpjInput(e.target.value))}
                        placeholder="000.000.000-00"
                        className="bg-secondary font-mono"
                        autoComplete="off"
                        enterKeyHint="done"
                      />
                    </div>
                    <div className="flex items-start gap-2">
                      <Checkbox
                        id="pix-not-br"
                        checked={pixNotBrazilian}
                        onCheckedChange={(c) => setPixNotBrazilian(c === true)}
                        className="mt-1"
                      />
                      <Label htmlFor="pix-not-br" className="text-sm font-normal leading-snug cursor-pointer">
                        Não sou brasileiro
                        <span className="block text-xs text-muted-foreground mt-1">
                          O PIX continua a exigir CPF ou CNPJ válidos para o titular do pagamento, conforme regras do
                          Mercado Pago no Brasil.
                        </span>
                      </Label>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Você terá a chance de revisar o pedido antes de finalizar o pagamento no banco.
                    </p>
                    <Button
                      type="button"
                      className="w-full"
                      onClick={() => void requestMercadoPagoPix()}
                      disabled={mpPixLoading}
                    >
                      {mpPixLoading ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          A gerar código PIX…
                        </>
                      ) : (
                        "Gerar código PIX"
                      )}
                    </Button>
                  </div>
                ) : null}

                {hasPixReceipt ? (
                  <div className="flex justify-end">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="text-xs"
                      onClick={() => {
                        setPixQrModalOpen(false)
                        setMpPix(null)
                        setMpPixKey(null)
                        setMpPixError(null)
                        if (onCheckoutSessionFulfilled) setCheckoutPollTarget(null)
                      }}
                    >
                      Alterar dados do pagador
                    </Button>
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
                    <Button type="button" variant="outline" size="sm" onClick={() => void requestMercadoPagoPix()}>
                      Tentar novamente
                    </Button>
                  </div>
                ) : hasPixReceipt ? (
                  <div className="min-w-0 space-y-3">
                    <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-3 sm:px-4 sm:py-4 dark:bg-amber-950/25">
                      <p className="text-sm font-medium text-amber-950 dark:text-amber-100">
                        Para completar o pagamento, use o código PIX abaixo:
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-amber-950/80 dark:text-amber-100/85">
                        <Clock className="h-4 w-4 shrink-0" aria-hidden />
                        <span>Pagamento pendente</span>
                      </div>
                      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                        <span className="text-amber-950/90 dark:text-amber-50">
                          Valor:{" "}
                          <strong className="font-semibold text-foreground">{pixAmountLabel}</strong>
                        </span>
                        {mpPix?.payment_id != null ? (
                          <span className="font-mono text-xs text-muted-foreground">
                            Mercado Pago #{mpPix.payment_id}
                          </span>
                        ) : null}
                      </div>
                      <Label className="mt-3 block text-amber-950 dark:text-amber-50">Pix copia e cola</Label>
                      <Input
                        value={copyPixValue}
                        readOnly
                        className="mt-1 min-w-0 border-amber-500/30 bg-background/80 font-mono text-[11px] sm:text-xs dark:bg-background/60"
                      />
                      <Button
                        type="button"
                        className="mt-3 w-full bg-brand text-brand-foreground hover:bg-brand/90"
                        onClick={handleCopyPix}
                      >
                        {pixCopied ? (
                          <>
                            <Check className="mr-2 h-4 w-4" />
                            Código copiado
                          </>
                        ) : (
                          <>
                            <Copy className="mr-2 h-4 w-4" />
                            Copiar código
                          </>
                        )}
                      </Button>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      className="w-full border-border"
                      onClick={() => setPixQrModalOpen(true)}
                    >
                      <QrCode className="mr-2 h-4 w-4" />
                      Ver código QR novamente
                    </Button>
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

      {selectedMethod === "card" && config.card.enabled ? (
        <Card className="min-w-0 border-border bg-card">
          <CardHeader className="min-w-0 space-y-2">
            <CardTitle className="flex flex-wrap items-center gap-2 text-lg font-semibold tracking-tight sm:text-xl md:text-2xl">
              <CreditCard className="h-5 w-5 shrink-0 text-brand" />
              Cartão
            </CardTitle>
            <CardDescription className="wrap-break-word">
              Pagamento seguro por {config.card.display_name}. Os dados do cartão são tratados apenas pelo gateway (Stripe
              Elements ou Brick Mercado Pago), não pela Registraaê.
            </CardDescription>
          </CardHeader>
          <CardContent className="min-w-0 space-y-4">
            {isValidEmail(effectivePayerEmail) ? (
              <div className="min-w-0 w-full max-w-full overflow-x-auto overscroll-x-contain">
                {config.card.provider === "stripe" ? (
                  <StripeCardCheckout
                    total={total}
                    payerEmail={effectivePayerEmail}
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
                    payerEmail={effectivePayerEmail}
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
              </div>
            ) : (
              <p className="wrap-break-word text-sm text-muted-foreground">
                {isAuthenticated
                  ? "Não foi possível obter o email da conta. Inicie sessão novamente ou contacte o suporte."
                  : "Preencha o email no passo «Dados do pagamento» para carregar o formulário de cartão."}
              </p>
            )}
          </CardContent>
        </Card>
      ) : null}

      <Dialog open={pixQrModalOpen} onOpenChange={setPixQrModalOpen}>
        <DialogContent className="max-h-[92vh] w-[calc(100vw-1.5rem)] max-w-md overflow-y-auto border-border p-4 sm:max-w-lg sm:p-6">
          <DialogHeader className="pr-8 text-left">
            <DialogTitle>Código PIX gerado</DialogTitle>
            <DialogDescription className="text-left">
              Conclua o pagamento no app do seu banco com o QR Code ou o Pix copia e cola.
            </DialogDescription>
          </DialogHeader>
          {copyPixValue ? (
            <div className="space-y-4">
              {qrImageSrc ? (
                <div className="mx-auto flex max-h-56 w-56 max-w-full justify-center overflow-hidden rounded-lg border border-border bg-white p-2 sm:max-h-64 sm:w-64">
                  {/* eslint-disable-next-line @next/next/no-img-element -- data URL do Mercado Pago */}
                  <img
                    src={qrImageSrc}
                    alt="QR Code PIX"
                    className="max-h-full max-w-full object-contain"
                  />
                </div>
              ) : (
                <p className="text-center text-sm text-muted-foreground">
                  QR visual indisponível; use o código copia e cola abaixo.
                </p>
              )}
              <p className="text-center text-xl font-bold tabular-nums text-foreground">{pixAmountLabel}</p>
              <div className="min-w-0 space-y-2">
                <Label htmlFor="pix-modal-copy">Pix copia e cola</Label>
                <Input
                  id="pix-modal-copy"
                  readOnly
                  value={copyPixValue}
                  className="font-mono text-[11px] sm:text-xs"
                />
              </div>
              <Button type="button" className="w-full bg-brand text-brand-foreground hover:bg-brand/90" onClick={handleCopyPix}>
                {pixCopied ? (
                  <>
                    <Check className="mr-2 h-4 w-4" />
                    Código copiado
                  </>
                ) : (
                  <>
                    <Copy className="mr-2 h-4 w-4" />
                    Copiar código
                  </>
                )}
              </Button>
              <ol className="list-decimal space-y-2 pl-5 text-sm text-muted-foreground">
                <li>Abra o app do seu banco.</li>
                <li>Escolha pagar com PIX.</li>
                <li>Selecione «Pix copia e cola» ou leia o QR Code.</li>
                <li>Cole o código ou confirme o pagamento e finalize.</li>
              </ol>
              <p className="text-xs text-muted-foreground">
                O pagamento será confirmado automaticamente na loja após a conclusão no banco.
              </p>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  )
}
