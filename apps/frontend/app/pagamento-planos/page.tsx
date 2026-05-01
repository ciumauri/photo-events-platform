"use client"

import { useState, useEffect, Suspense } from "react"
import { useSearchParams, useRouter } from "next/navigation"
import Link from "next/link"
import { Header } from "@/components/header"
import { PaymentMethods } from "@/components/payment-methods"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { ChevronLeft, CheckCircle2, Sparkles, Loader2 } from "lucide-react"

const PLAN_INFO: Record<string, { name: string; price: number }> = {
  PRO: { name: "Pro", price: 29.9 },
  PRO_PLUS: { name: "Pro Plus", price: 49.9 },
  ENTERPRISE: { name: "Enterprise", price: 79.9 },
}

function PagamentoPlanosContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const planId = searchParams.get("plan")?.toUpperCase() || ""

  const [paymentComplete, setPaymentComplete] = useState(false)
  const [isProcessingPayment, setIsProcessingPayment] = useState(false)
  const [guestEmail, setGuestEmail] = useState("")
  const [guestName, setGuestName] = useState("")

  const plan = planId && PLAN_INFO[planId] ? PLAN_INFO[planId] : null

  useEffect(() => {
    if (!planId || !plan) router.replace("/planos")
  }, [planId, plan, router])

  const handlePaymentComplete = async (_pay: {
    method: "pix" | "card"
    mercadoPagoPaymentId?: number
    stripePaymentIntentId?: string
  }) => {
    setIsProcessingPayment(true)
    try {
      // TODO: integrar com API de assinatura (criar pedido de plano, webhook; _pay.method indica o meio)
      await new Promise((r) => setTimeout(r, 1500))
      setPaymentComplete(true)
    } finally {
      setIsProcessingPayment(false)
    }
  }

  if (!plan) return null

  if (paymentComplete) {
    return (
      <div className="flex min-h-screen w-full min-w-0 flex-col overflow-x-clip bg-background">
        <Header />
        <main className="mx-auto w-full min-w-0 max-w-2xl flex-1 px-4 py-12 sm:px-6 lg:px-8">
          <div className="text-center">
            <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-success/10">
              <CheckCircle2 className="h-10 w-10 text-success" />
            </div>
            <h1 className="text-2xl font-bold sm:text-3xl">Pagamento recebido!</h1>
            <p className="mt-2 text-muted-foreground">
              Sua assinatura do Plano {plan.name} será ativada em breve.
            </p>
          </div>
          <Card className="mt-8 border-border bg-card">
            <CardContent className="pt-6">
              <p className="text-sm text-muted-foreground text-center">
                Você receberá um e-mail de confirmação. O recurso &quot;Melhorar com IA&quot; estará disponível após a ativação.
              </p>
            </CardContent>
          </Card>
          <div className="mt-8 flex flex-col sm:flex-row gap-3 justify-center">
            <Button asChild className="bg-brand hover:bg-brand">
              <Link href="/meus-albuns">Ir para Meus Álbuns</Link>
            </Button>
            <Button variant="outline" asChild>
              <Link href="/">Voltar ao início</Link>
            </Button>
          </div>
        </main>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen w-full min-w-0 flex-col overflow-x-clip bg-background">
      <Header />
      <main className="mx-auto w-full min-w-0 max-w-5xl px-4 py-6 sm:px-6 lg:px-8">
        <Link
          href={`/carrinho-planos?plan=${planId}`}
          className="mb-6 inline-flex items-center text-sm text-muted-foreground hover:text-foreground"
        >
          <ChevronLeft className="mr-1 h-4 w-4" />
          Voltar ao carrinho
        </Link>

        <h1 className="mb-8 text-2xl font-bold sm:text-3xl">Finalizar assinatura</h1>

        <div className="grid w-full min-w-0 gap-8 lg:grid-cols-5">
          <div className="min-w-0 space-y-6 lg:col-span-3">
            <PaymentMethods
              total={plan.price}
              isAuthenticated={false}
              guestEmail={guestEmail}
              guestName={guestName}
              onGuestEmailChange={setGuestEmail}
              onGuestNameChange={setGuestName}
              onPaymentComplete={handlePaymentComplete}
              isProcessing={isProcessingPayment}
            />
          </div>

          <div className="min-w-0 lg:col-span-2">
            <Card className="sticky top-24 min-w-0 border-border bg-card lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto">
              <CardHeader>
                <CardTitle>Resumo</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex min-w-0 flex-wrap items-center gap-3">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-brand/20 text-brand">
                    <Sparkles className="h-6 w-6" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">Plano {plan.name}</p>
                    <p className="text-sm text-muted-foreground">Assinatura mensal</p>
                  </div>
                  <p className="whitespace-nowrap font-medium sm:ml-auto">R$ {plan.price.toFixed(2)}/mês</p>
                </div>
                <Separator />
                <div className="flex items-center justify-between">
                  <span className="font-medium">Total</span>
                  <span className="text-xl font-bold text-brand">R$ {plan.price.toFixed(2)}</span>
                </div>
                <div className="rounded-lg bg-secondary/50 p-3">
                  <p className="text-xs text-muted-foreground">
                    Cobrança mensal. Cancele quando quiser. Recursos de IA liberados após confirmação do pagamento.
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
    </div>
  )
}

function Loading() {
  return (
    <div className="flex min-h-screen w-full min-w-0 items-center justify-center overflow-x-clip bg-background">
      <Loader2 className="h-8 w-8 animate-spin text-brand" />
    </div>
  )
}

export default function PagamentoPlanosPage() {
  return (
    <Suspense fallback={<Loading />}>
      <PagamentoPlanosContent />
    </Suspense>
  )
}
