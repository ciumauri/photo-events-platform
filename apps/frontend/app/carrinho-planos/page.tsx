"use client"

import { useSearchParams, useRouter } from "next/navigation"
import Link from "next/link"
import { Header } from "@/components/header"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { ShoppingCart, ArrowRight, Sparkles } from "lucide-react"

const PLAN_INFO: Record<string, { name: string; price: string; priceValue: number }> = {
  PRO: { name: "Pro", price: "R$ 29,90/mês", priceValue: 29.9 },
  PRO_PLUS: { name: "Pro Plus", price: "R$ 49,90/mês", priceValue: 49.9 },
  ENTERPRISE: { name: "Enterprise", price: "R$ 79,90/mês", priceValue: 79.9 },
}

export default function CarrinhoPlanosPage() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const planId = searchParams.get("plan")?.toUpperCase() || ""

  const plan = planId && PLAN_INFO[planId] ? PLAN_INFO[planId] : null

  if (!planId || !plan) {
    if (typeof window !== "undefined") router.replace("/planos")
    return null
  }

  return (
    <>
      <Header />
      <main className="min-h-screen bg-gradient-to-b from-background to-muted/20">
        <div className="mx-auto max-w-2xl px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
          <div className="mb-8">
            <Link
              href="/planos"
              className="text-sm text-muted-foreground hover:text-foreground inline-flex items-center gap-1"
            >
              ← Voltar aos planos
            </Link>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShoppingCart className="h-5 w-5" />
                Carrinho
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between rounded-lg border border-border bg-secondary/50 p-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-purple-500/20 text-purple-500">
                    <Sparkles className="h-6 w-6" />
                  </div>
                  <div>
                    <p className="font-semibold">Plano {plan.name}</p>
                    <p className="text-sm text-muted-foreground">Assinatura mensal</p>
                  </div>
                </div>
                <p className="font-semibold text-purple-500">{plan.price}</p>
              </div>

              <div className="flex flex-col sm:flex-row gap-3 pt-2">
                <Button asChild size="lg" className="flex-1 bg-purple-500 hover:bg-purple-600">
                  <Link href={`/pagamento-planos?plan=${planId}`}>
                    Finalizar compra
                    <ArrowRight className="ml-2 h-5 w-5" />
                  </Link>
                </Button>
                <Button asChild variant="outline" size="lg">
                  <Link href="/planos">Escolher outro plano</Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    </>
  )
}
