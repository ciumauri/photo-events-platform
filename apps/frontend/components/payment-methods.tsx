"use client"

import { useState, useEffect, useCallback } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Separator } from "@/components/ui/separator"
import { CreditCard, QrCode, Copy, Check, Loader2, AlertCircle } from "lucide-react"
import { getPublicPaymentConfig, type PublicCheckoutConfig } from "@/lib/api/checkout"
import { toast } from "@/lib/utils/toast"
import type { PaymentMethod } from "@/lib/api/orders"

export type PaymentCompletePayload = { method: PaymentMethod }

interface PaymentMethodsProps {
  total: number
  onPaymentComplete: (payload: PaymentCompletePayload) => void
  isProcessing?: boolean
}

const PLACEHOLDER_PIX =
  "00020126580014br.gov.bcb.pix0136a1b2c3d4-e5f6-7890-abcd-ef1234567890"

export function PaymentMethods({
  total,
  onPaymentComplete,
  isProcessing: externalIsProcessing = false,
}: PaymentMethodsProps) {
  const [config, setConfig] = useState<PublicCheckoutConfig | null>(null)
  const [configError, setConfigError] = useState<string | null>(null)
  const [configLoading, setConfigLoading] = useState(true)
  const [method, setMethod] = useState<PaymentMethod>("pix")
  const [isProcessing, setIsProcessing] = useState(false)
  const [pixCopied, setPixCopied] = useState(false)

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

  const handleCopyPix = () => {
    navigator.clipboard.writeText(PLACEHOLDER_PIX)
    setPixCopied(true)
    setTimeout(() => setPixCopied(false), 2000)
  }

  const handleCardPayment = async () => {
    if (!config?.card.enabled) return
    setIsProcessing(true)
    try {
      await new Promise((resolve) => setTimeout(resolve, 1500))
      await onPaymentComplete({ method: "card" })
    } finally {
      setIsProcessing(false)
    }
  }

  const handlePixPayment = async () => {
    if (!config?.pix.enabled) return
    setIsProcessing(true)
    try {
      await new Promise((resolve) => setTimeout(resolve, 1500))
      await onPaymentComplete({ method: "pix" })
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
              {config.pix.display_name} — o QR e o código de copia e cola reais serão fornecidos pela API do
              gateway quando a integração de cobrança estiver ligada. Abaixo, apenas um placeholder de checkout.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="mx-auto flex aspect-square w-48 items-center justify-center rounded-lg border-2 border-dashed border-border bg-muted/30 p-4">
              <span className="text-center text-xs text-muted-foreground">QR (placeholder)</span>
            </div>
            <div className="space-y-2">
              <Label>Código PIX (demonstração)</Label>
              <div className="flex gap-2">
                <Input value={PLACEHOLDER_PIX} readOnly className="bg-secondary font-mono text-xs" />
                <Button type="button" variant="outline" size="icon" onClick={handleCopyPix}>
                  {pixCopied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                </Button>
              </div>
            </div>
            <Separator />
            <Button
              className="w-full"
              size="lg"
              onClick={handlePixPayment}
              disabled={isProcessingPayment}
            >
              {isProcessingPayment ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  A processar...
                </>
              ) : (
                `Confirmar pagamento PIX — R$ ${total.toFixed(2)}`
              )}
            </Button>
            <p className="text-sm text-muted-foreground rounded-lg bg-secondary/50 p-3">
              Após o pagamento, as fotos serão associadas à sua conta. A confirmação do PIX no gateway é
              notificada ao servidor (webhook) em produção.
            </p>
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
            <CardDescription>Processado por {config.card.display_name} (Stripe.js / Mercado Pago Bricks, etc.)</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              O formulário seguro do cartão será carregado aqui (publishable key já disponível no cliente).
              Ainda em modo demonstração — sem cobrança real.
            </p>
            <div className="space-y-2">
              <Label htmlFor="card-number">Número do cartão</Label>
              <Input id="card-number" placeholder="0000 0000 0000 0000" className="bg-secondary" disabled />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="expiry">Validade</Label>
                <Input id="expiry" placeholder="MM/AA" className="bg-secondary" disabled />
              </div>
              <div className="space-y-2">
                <Label htmlFor="cvv">CVV</Label>
                <Input id="cvv" placeholder="123" className="bg-secondary" disabled />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="name">Nome no cartão</Label>
              <Input id="name" placeholder="Como está no cartão" className="bg-secondary" disabled />
            </div>
            <Separator />
            <Button className="w-full" size="lg" onClick={handleCardPayment} disabled={isProcessingPayment}>
              {isProcessingPayment ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  A processar...
                </>
              ) : (
                `Pagar R$ ${total.toFixed(2)}`
              )}
            </Button>
          </CardContent>
        </Card>
      ) : null}
    </div>
  )
}
