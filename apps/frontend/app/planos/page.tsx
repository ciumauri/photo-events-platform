"use client"

import Link from "next/link"
import { Header } from "@/components/header"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Check, Sparkles, Zap, Building2 } from "lucide-react"

const PLANS = [
  {
    id: "FREE",
    name: "Free",
    description: "Para começar a publicar álbuns",
    price: "R$ 0",
    period: "/mês",
    icon: <Zap className="h-6 w-6" />,
    features: [
      "Álbuns e fotos ilimitados",
      "Venda de fotos para clientes",
      "Sem recursos de IA",
    ],
    cta: "Plano atual",
    ctaHref: null,
    highlighted: false,
  },
  {
    id: "PRO",
    name: "Pro",
    description: "Recursos de IA para fotógrafos",
    price: "R$ 29,90",
    period: "/mês",
    icon: <Sparkles className="h-6 w-6 text-purple-500" />,
    features: [
      "Tudo do Free",
      "Tratar imagens com IA no upload",
      "Melhorar com IA (iluminação, cores, contraste)",
      "Até 500 fotos/mês processadas com IA",
    ],
    cta: "Assinar Pro",
    ctaHref: "/carrinho-planos?plan=PRO",
    highlighted: false,
  },
  {
    id: "PRO_PLUS",
    name: "Pro Plus",
    description: "Para estúdios e alto volume",
    price: "R$ 49,90",
    period: "/mês",
    icon: <Sparkles className="h-6 w-6 text-purple-500" />,
    features: [
      "Tudo do Pro",
      "Até 2.000 fotos/mês com IA",
      "Suporte prioritário",
    ],
    cta: "Assinar Pro Plus",
    ctaHref: "/carrinho-planos?plan=PRO_PLUS",
    highlighted: true,
  },
  {
    id: "ENTERPRISE",
    name: "Enterprise",
    description: "Soluções sob medida",
    price: "R$ 79,90",
    period: "/mês",
    icon: <Building2 className="h-6 w-6" />,
    features: [
      "Volume customizado de IA",
      "API e integrações",
      "Gerente de conta dedicado",
    ],
    cta: "Assinar Enterprise",
    ctaHref: "/carrinho-planos?plan=ENTERPRISE",
    highlighted: false,
  },
]

export default function PlanosPage() {
  return (
    <>
      <Header />
      <main className="min-h-screen bg-gradient-to-b from-background to-muted/20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
          <div className="text-center mb-12">
            <h1 className="text-3xl sm:text-4xl font-bold mb-2">Planos para Fotógrafos</h1>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              Escolha o plano ideal e use IA para melhorar suas fotos automaticamente.
            </p>
            <Link href="/photo-ai-tutorial" className="inline-block mt-4 text-sm text-purple-500 hover:text-purple-400 font-medium">
              Saiba como funciona a IA →
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {PLANS.map((plan) => (
              <Card
                key={plan.id}
                className={`flex flex-col ${
                  plan.highlighted
                    ? "border-purple-500 ring-2 ring-purple-500/20 shadow-lg"
                    : ""
                }`}
              >
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                      {plan.icon}
                    </div>
                    {plan.highlighted && (
                      <Badge className="bg-purple-500 text-white">Recomendado</Badge>
                    )}
                  </div>
                  <CardTitle className="text-xl mt-2">{plan.name}</CardTitle>
                  <CardDescription>{plan.description}</CardDescription>
                  <div className="pt-2">
                    <span className="text-2xl font-bold">{plan.price}</span>
                    {plan.period && (
                      <span className="text-muted-foreground text-sm">{plan.period}</span>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="flex-1 space-y-3">
                  {plan.features.map((feature, i) => (
                    <div key={i} className="flex items-start gap-2 text-sm">
                      <Check className="h-4 w-4 text-green-500 flex-shrink-0 mt-0.5" />
                      <span>{feature}</span>
                    </div>
                  ))}
                </CardContent>
                <CardFooter>
                  {plan.ctaHref ? (
                    <Button
                      asChild
                      className="w-full"
                      variant={plan.highlighted ? "default" : "outline"}
                      size="lg"
                    >
                      <Link href={plan.ctaHref}>{plan.cta}</Link>
                    </Button>
                  ) : (
                    <Button className="w-full" variant="secondary" size="lg" disabled>
                      {plan.cta}
                    </Button>
                  )}
                </CardFooter>
              </Card>
            ))}
          </div>

          <div className="mt-12 text-center">
            <p className="text-sm text-muted-foreground mb-4">
              Ao assinar, você recebe acesso aos recursos de IA no mesmo dia.
            </p>
            <Link href="/suporte">
              <Button variant="ghost" size="sm">
                Dúvidas? Fale com o suporte
              </Button>
            </Link>
          </div>
        </div>
      </main>
    </>
  )
}
