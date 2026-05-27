"use client"

import { useState, useEffect } from "react"
import { useSearchParams } from "next/navigation"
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
import { Mail, MessageSquare, HelpCircle, FileText, Shield } from "lucide-react"
import Link from "next/link"

export default function SuportePage() {
  const searchParams = useSearchParams()
  const assuntoFromUrl = searchParams.get("assunto") ?? ""

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    subject: assuntoFromUrl,
    category: "",
    message: "",
  })
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (assuntoFromUrl) {
      setFormData((prev) => ({ ...prev, subject: assuntoFromUrl }))
    }
  }, [assuntoFromUrl])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSubmitting(true)

    // Validação básica
    if (!formData.name || !formData.email || !formData.subject || !formData.message) {
      toast.error("Por favor, preencha todos os campos obrigatórios")
      setIsSubmitting(false)
      return
    }

    // Simular envio (aqui você integraria com seu sistema de suporte)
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

  const faqs = [
    {
      question: "Como faço para comprar fotos?",
      answer: "Navegue pelos álbuns disponíveis, encontre as fotos que deseja e adicione-as ao carrinho. Depois, finalize a compra na página de pagamento.",
    },
    {
      question: "Quais formas de pagamento são aceitas?",
      answer: "Aceitamos cartões de crédito e débito através de nossos parceiros de pagamento seguros.",
    },
    {
      question: "Como faço download das fotos compradas?",
      answer: "Após a confirmação do pagamento, você pode acessar suas fotos na página 'Minhas Fotos' e fazer o download.",
    },
    {
      question: "Posso usar as fotos comercialmente?",
      answer: "As fotos compradas são para uso pessoal. Para uso comercial, entre em contato com o fotógrafo do álbum.",
    },
    {
      question: "Como me torno um fotógrafo na plataforma?",
      answer: "Ao se cadastrar, escolha a opção 'Fotógrafo'. Depois, você poderá criar álbuns e fazer upload de fotos.",
    },
    {
      question: "Como funciona o reconhecimento facial?",
      answer: "O reconhecimento facial permite que você encontre fotos suas nos álbuns. Envie uma foto sua e o sistema buscará fotos similares.",
    },
  ]

  return (
    <PageShell>
      <PageHero
        size="standard"
        title={
          <>
            Central de <span className="text-brand">Suporte</span>
          </>
        }
        description="Envie sua dúvida ou consulte as perguntas frequentes."
      />
      <main className={PAGE_MAIN_CLASS}>
        <div className="grid gap-8 md:grid-cols-2">
          {/* Formulário de Contato */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MessageSquare className="h-5 w-5" />
                Entre em Contato
              </CardTitle>
              <CardDescription>
                Envie sua dúvida ou solicitação e nossa equipe responderá o mais breve possível.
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
                  <Select value={formData.category} onValueChange={(value) => setFormData({ ...formData, category: value as string })}>
                    <SelectTrigger>
                      <SelectValue placeholder="Selecione uma categoria" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="technical">Problema Técnico</SelectItem>
                      <SelectItem value="payment">Dúvida sobre Pagamento</SelectItem>
                      <SelectItem value="account">Conta e Acesso</SelectItem>
                      <SelectItem value="photos">Dúvida sobre Fotos</SelectItem>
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
                    placeholder="Resumo do seu problema ou dúvida"
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="message">Mensagem *</Label>
                  <Textarea
                    id="message"
                    value={formData.message}
                    onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                    placeholder="Descreva sua dúvida ou problema em detalhes..."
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

          {/* FAQs e Links Úteis */}
          <div className="space-y-6">
            {/* FAQs */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <HelpCircle className="h-5 w-5" />
                  Perguntas Frequentes
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {faqs.map((faq, index) => (
                  <div key={index} className="space-y-1">
                    <h3 className="font-medium text-foreground">{faq.question}</h3>
                    <p className="text-sm text-muted-foreground">{faq.answer}</p>
                  </div>
                ))}
              </CardContent>
            </Card>

            {/* Links Úteis */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <FileText className="h-5 w-5" />
                  Documentos
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <Link href="/termos" className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors">
                  <FileText className="h-4 w-4" />
                  Termos de Uso
                </Link>
                <Link href="/privacidade" className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors">
                  <Shield className="h-4 w-4" />
                  Política de Privacidade
                </Link>
              </CardContent>
            </Card>

            {/* Informações de Contato */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Mail className="h-5 w-5" />
                  Outros Canais
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm text-muted-foreground">
                <p>E-mail: suporte@registraae.com</p>
                <p>Horário de atendimento: Segunda a Sexta, 9h às 18h</p>
                <p className="pt-2 text-xs">Tempo médio de resposta: 24-48 horas</p>
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
    </PageShell>
  )
}
