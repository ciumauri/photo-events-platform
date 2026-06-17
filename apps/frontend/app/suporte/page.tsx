"use client"

import { useState, useEffect, useMemo } from "react"
import { useSearchParams } from "next/navigation"
import Link from "next/link"
import { PageHero } from "@/components/page-hero"
import { PageShell } from "@/components/page-shell"
import { PAGE_MAIN_CLASS } from "@/lib/page-layout"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { toast } from "@/lib/utils/toast"
import { Mail, MessageSquare, HelpCircle, FileText, Shield, ChevronRight } from "lucide-react"
import { cn } from "@/lib/utils"
import {
  HELP_QUICK_TOPICS,
  HELP_FAQ_ITEMS,
  HELP_CANCELLATION_HIGHLIGHT,
  type HelpTopicId,
} from "@/lib/help-center-content"

const FAQ_BY_ID = Object.fromEntries(HELP_FAQ_ITEMS.map((item) => [item.id, item])) as Record<
  string,
  (typeof HELP_FAQ_ITEMS)[number]
>

export default function SuportePage() {
  const searchParams = useSearchParams()
  const assuntoFromUrl = searchParams.get("assunto") ?? ""
  const categoriaFromUrl = searchParams.get("categoria") ?? ""

  const [openFaqId, setOpenFaqId] = useState<string | null>(null)
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    subject: assuntoFromUrl,
    category: categoriaFromUrl,
    message: "",
  })
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (assuntoFromUrl) {
      setFormData((prev) => ({ ...prev, subject: assuntoFromUrl }))
    }
    if (categoriaFromUrl) {
      setFormData((prev) => ({ ...prev, category: categoriaFromUrl }))
    }
  }, [assuntoFromUrl, categoriaFromUrl])

  useEffect(() => {
    const hash = typeof window !== "undefined" ? window.location.hash.replace("#", "") : ""
    if (!hash) return

    if (hash === "cancelamento-compras" || hash === "cancelar-compra") {
      const section = document.getElementById("cancelamento-compras")
      if (section) {
        requestAnimationFrame(() => section.scrollIntoView({ behavior: "smooth", block: "start" }))
      }
      return
    }

    const faqId = hash.startsWith("faq-") ? hash.slice(4) : hash
    setOpenFaqId(faqId)
    const el = document.getElementById(`faq-${faqId}`)
    if (el) {
      requestAnimationFrame(() => el.scrollIntoView({ behavior: "smooth", block: "start" }))
    }
  }, [])

  const orderedFaqs = useMemo(() => HELP_FAQ_ITEMS, [])

  const toggleFaq = (id: string) => {
    setOpenFaqId((prev) => (prev === id ? null : id))
  }

  const scrollToTopic = (id: HelpTopicId) => {
    if (id === "cancelar-compra") {
      const section = document.getElementById("cancelamento-compras")
      if (section) {
        section.scrollIntoView({ behavior: "smooth", block: "start" })
        if (typeof window !== "undefined") {
          window.history.replaceState(null, "", "#cancelamento-compras")
        }
      }
      return
    }

    setOpenFaqId(id)
    const el = document.getElementById(`faq-${id}`)
    if (el) {
      requestAnimationFrame(() => {
        el.scrollIntoView({ behavior: "smooth", block: "start" })
      })
      if (typeof window !== "undefined") {
        window.history.replaceState(null, "", `#faq-${id}`)
      }
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSubmitting(true)

    if (!formData.name || !formData.email || !formData.subject || !formData.message) {
      toast.error("Por favor, preencha todos os campos obrigatórios")
      setIsSubmitting(false)
      return
    }

    setTimeout(() => {
      toast.success("Mensagem enviada com sucesso!", {
        description: "Nossa equipe entrará em contato em breve.",
      })
      setFormData({
        name: "",
        email: "",
        subject: "",
        category: "",
        message: "",
      })
      setIsSubmitting(false)
    }, 1000)
  }

  return (
    <PageShell>
      <PageHero
        size="standard"
        title={
          <>
            Central de <span className="text-brand">Ajuda</span>
          </>
        }
        description="Tudo o que você precisa saber para encontrar, comprar, baixar e gerenciar suas fotos."
      />
      <main className={PAGE_MAIN_CLASS}>
        {/* Tópicos rápidos */}
        <section className="mb-10">
          <h2 className="mb-4 text-lg font-semibold">Tópicos principais</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {HELP_QUICK_TOPICS.map((topic) => {
              const Icon = topic.icon
              return (
                <button
                  key={topic.id}
                  type="button"
                  onClick={() => scrollToTopic(topic.id)}
                  className="flex items-start gap-3 rounded-xl border border-border bg-card p-4 text-left transition-colors hover:border-brand/40 hover:bg-brand/5"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand/10">
                    <Icon className="h-5 w-5 text-brand" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium leading-snug">{topic.title}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{topic.description}</p>
                  </div>
                  <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-muted-foreground" />
                </button>
              )
            })}
          </div>
        </section>

        {/* Destaque cancelamento */}
        <section
          id="cancelamento-compras"
          className="mb-10 scroll-mt-24 rounded-xl border border-brand/30 bg-brand/5 p-6 sm:p-8"
        >
          <h2 className="text-xl font-semibold">{HELP_CANCELLATION_HIGHLIGHT.title}</h2>
          <p className="mt-2 text-sm text-muted-foreground">{HELP_CANCELLATION_HIGHLIGHT.intro}</p>
          <ol className="mt-6 space-y-4">
            {HELP_CANCELLATION_HIGHLIGHT.steps.map((step) => (
              <li key={step.title} className="rounded-lg border border-border bg-card p-4">
                <p className="font-medium">{step.title}</p>
                <p className="mt-1 text-sm text-muted-foreground">{step.body}</p>
              </li>
            ))}
          </ol>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button asChild>
              <Link href={HELP_CANCELLATION_HIGHLIGHT.ctaHref}>
                {HELP_CANCELLATION_HIGHLIGHT.ctaLabel}
              </Link>
            </Button>
            <Button variant="outline" asChild>
              <Link href={HELP_CANCELLATION_HIGHLIGHT.supportHref}>
                {HELP_CANCELLATION_HIGHLIGHT.supportLabel}
              </Link>
            </Button>
          </div>
          {FAQ_BY_ID["reembolso"] ? (
            <p className="mt-4 text-sm text-muted-foreground">
              <strong className="text-foreground">Reembolso:</strong> {FAQ_BY_ID["reembolso"].answer}
            </p>
          ) : null}
        </section>

        {/* FAQ */}
        <section className="mb-10">
          <h2 className="mb-2 text-lg font-semibold">Perguntas e respostas</h2>
          <p className="mb-6 text-sm text-muted-foreground">
            Veja as dúvidas mais frequentes sobre o Registraaê.
          </p>
          <div className="space-y-2">
            {orderedFaqs.map((faq) => {
              const isOpen = openFaqId === faq.id
              return (
                <div
                  key={faq.id}
                  id={`faq-${faq.id}`}
                  className="scroll-mt-24 rounded-lg border border-border bg-card"
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => toggleFaq(faq.id)}
                    className="flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-3 text-left font-medium"
                  >
                    <span>{faq.question}</span>
                    <ChevronRight
                      className={cn(
                        "h-4 w-4 shrink-0 text-muted-foreground transition-transform",
                        isOpen && "rotate-90",
                      )}
                    />
                  </button>
                  {isOpen ? (
                    <div className="border-t border-border px-4 py-3 text-sm text-muted-foreground">
                      {faq.answer}
                    </div>
                  ) : null}
                </div>
              )
            })}
          </div>
        </section>

        <div className="grid gap-8 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MessageSquare className="h-5 w-5" />
                Entre em Contato
              </CardTitle>
              <CardDescription>
                Não encontrou a resposta? Envie sua dúvida — cancelamentos, reembolsos e problemas técnicos.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="name">Nome *</Label>
                  <Input
                    id="name"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="Seu nome completo"
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="email">E-mail *</Label>
                  <Input
                    id="email"
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="seu@email.com"
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="category">Categoria</Label>
                  <Select
                    value={formData.category || "none"}
                    onValueChange={(value) =>
                      setFormData({ ...formData, category: value === "none" ? "" : String(value) })
                    }
                  >
                    <SelectTrigger id="category">
                      <SelectValue placeholder="Selecione uma categoria" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Selecione uma categoria</SelectItem>
                      <SelectItem value="cancelamento">Cancelamento de compra</SelectItem>
                      <SelectItem value="reembolso">Reembolso</SelectItem>
                      <SelectItem value="payment">Pagamento e PIX</SelectItem>
                      <SelectItem value="technical">Problema técnico</SelectItem>
                      <SelectItem value="account">Conta e acesso</SelectItem>
                      <SelectItem value="photos">Fotos e download</SelectItem>
                      <SelectItem value="other">Outro</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="subject">Assunto *</Label>
                  <Input
                    id="subject"
                    value={formData.subject}
                    onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                    placeholder="Ex.: Cancelamento de compra pendente"
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="message">Mensagem *</Label>
                  <Textarea
                    id="message"
                    value={formData.message}
                    onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                    placeholder="Inclua e-mail da compra, data e o que aconteceu..."
                    rows={5}
                    required
                  />
                </div>

                <Button type="submit" className="w-full" disabled={isSubmitting}>
                  {isSubmitting ? "Enviando..." : "Enviar Mensagem"}
                </Button>
              </form>
            </CardContent>
          </Card>

          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <HelpCircle className="h-5 w-5" />
                  Atalhos
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <Link href="/minhas-fotos" className="block text-brand hover:underline">
                  Minhas Fotos — compras e downloads
                </Link>
                <Link href="/" className="block text-muted-foreground hover:text-foreground">
                  Explorar álbuns
                </Link>
                <Link href="/login" className="block text-muted-foreground hover:text-foreground">
                  Entrar na conta
                </Link>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <FileText className="h-5 w-5" />
                  Documentos
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <Link
                  href="/termos"
                  className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors"
                >
                  <FileText className="h-4 w-4" />
                  Termos de Uso
                </Link>
                <Link
                  href="/privacidade"
                  className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors"
                >
                  <Shield className="h-4 w-4" />
                  Política de Privacidade
                </Link>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Mail className="h-5 w-5" />
                  Outros canais
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm text-muted-foreground">
                <p>
                  E-mail:{" "}
                  <a href="mailto:suporte@registraae.com" className="text-brand hover:underline">
                    suporte@registraae.com
                  </a>
                </p>
                <p>Horário de atendimento: Segunda a Sexta, 9h às 18h</p>
                <p className="pt-2 text-xs">Tempo médio de resposta: 24–48 horas</p>
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
    </PageShell>
  )
}
