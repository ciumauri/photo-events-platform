'use client';

import { useState } from 'react';
import { PageHero } from '@/components/page-hero';
import { PageShell } from '@/components/page-shell';
import { PAGE_MAIN_CLASS } from '@/lib/page-layout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { toast } from '@/lib/utils/toast';
import {
  Building2,
  Camera,
  Handshake,
  Megaphone,
  Trophy,
  CheckCircle2,
} from 'lucide-react';

const BENEFITS = [
  {
    title: 'Zero custo de implementação',
    description: 'Você não paga nada para homologar o seu evento na nossa plataforma.',
  },
  {
    title: 'Divulgação orgânica',
    description:
      'Participantes felizes compartilhando fotos profissionais com a marca do seu evento nas redes sociais.',
  },
  {
    title: 'Atração de fotógrafos',
    description:
      'Os melhores profissionais dão preferência a eventos integrados ao RegistraAê pela facilidade de venda.',
  },
] as const;

const PARTNER_TYPES = [
  {
    icon: Trophy,
    title: 'Organizadores e assessorias esportivas',
    description: 'Circuitos de corrida, maratonas, futebol, crossfit e beach tennis.',
  },
  {
    icon: Megaphone,
    title: 'Produtoras de eventos e festivais',
    description: 'Shows, festas universitárias, formaturas e eventos corporativos.',
  },
  {
    icon: Camera,
    title: 'Fotógrafos e agências',
    description: 'Profissionais que transformam cliques em receita com nossa distribuição.',
  },
] as const;

const STEPS = [
  'Cadastre seu evento: informe data, local e o nicho na plataforma.',
  'Conecte os fotógrafos: álbuns organizados por categorias ou horários.',
  'O público encontra e compra: link direto ou busca na home.',
  'Pagou, baixou: arquivo em alta resolução na hora.',
] as const;

const PARTNER_TYPE_OPTIONS = [
  { value: 'organizador', label: 'Organizador de evento' },
  { value: 'assessoria', label: 'Assessoria esportiva' },
  { value: 'produtora', label: 'Produtora / festival' },
  { value: 'fotografo', label: 'Fotógrafo independente' },
  { value: 'agencia', label: 'Agência' },
  { value: 'outro', label: 'Outro' },
] as const;

export default function ParceirosPage() {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    partnerType: '',
    message: '',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.name || !formData.email || !formData.partnerType || !formData.message) {
      toast.error('Por favor, preencha todos os campos obrigatórios');
      return;
    }

    setIsSubmitting(true);
    setTimeout(() => {
      toast.success('Solicitação enviada com sucesso!', {
        description: 'Nossa equipe entrará em contato em breve.',
      });
      setFormData({ name: '', email: '', partnerType: '', message: '' });
      setIsSubmitting(false);
    }, 1000);
  };

  return (
    <PageShell>
      <PageHero
        size="standard"
        title={
          <>
            Leve o RegistraAê para o seu evento e eleve a experiência dos seus{' '}
            <span className="text-brand">participantes</span>.
          </>
        }
        description="Parceria para organizadores que querem entregar fotos profissionais sem se preocupar com a tecnologia."
      />

      <main className={PAGE_MAIN_CLASS}>
        <section className="mx-auto max-w-3xl">
          <p className="text-base leading-relaxed text-muted-foreground sm:text-lg">
            Se você organiza competições esportivas, festivais ou eventos sociais, sabe que a foto
            oficial é um dos maiores desejos do público. Ser parceiro do RegistraAê significa dar
            acesso rápido e profissional às memórias do seu evento, sem infraestrutura de entrega
            do seu lado.
          </p>
        </section>

        <section className="mt-12 grid gap-6 md:grid-cols-3">
          {BENEFITS.map(({ title, description }) => (
            <Card key={title} className="border-border">
              <CardHeader>
                <CardTitle className="text-base text-brand">{title}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">{description}</p>
              </CardContent>
            </Card>
          ))}
        </section>

        <section className="mt-16">
          <h2 className="text-center text-2xl font-bold tracking-tight text-foreground">
            Quem são nossos <span className="text-brand">parceiros</span>?
          </h2>
          <div className="mt-8 grid gap-6 md:grid-cols-3">
            {PARTNER_TYPES.map(({ icon: Icon, title, description }) => (
              <Card key={title} className="border-border bg-card text-center">
                <CardHeader className="items-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-brand/10 text-brand">
                    <Icon className="h-6 w-6" aria-hidden />
                  </div>
                  <CardTitle className="text-lg">{title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground">{description}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        <section className="mt-16 rounded-xl border border-border bg-secondary/50 p-6 sm:p-8">
          <h2 className="flex items-center gap-2 text-xl font-bold text-foreground sm:text-2xl">
            <Handshake className="h-6 w-6 text-brand" aria-hidden />
            Como funciona a <span className="text-brand">parceria</span>?
          </h2>
          <ol className="mt-6 space-y-4">
            {STEPS.map((step, index) => (
              <li key={step} className="flex gap-3 text-muted-foreground">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand text-xs font-bold text-brand-foreground">
                  {index + 1}
                </span>
                <span className="pt-0.5 text-sm leading-relaxed sm:text-base">{step}</span>
              </li>
            ))}
          </ol>
        </section>

        <section className="mt-16">
          <Card className="mx-auto max-w-xl border-border">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Building2 className="h-5 w-5 text-brand" />
                Quero ser um evento parceiro
              </CardTitle>
              <CardDescription>
                Preencha o formulário e nossa equipe retorna com os próximos passos.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="partner-name">Nome *</Label>
                  <Input
                    id="partner-name"
                    value={formData.name}
                    onChange={(e) => setFormData((p) => ({ ...p, name: e.target.value }))}
                    placeholder="Seu nome"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="partner-email">Email *</Label>
                  <Input
                    id="partner-email"
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData((p) => ({ ...p, email: e.target.value }))}
                    placeholder="seu@email.com"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="partner-type">Tipo de parceiro *</Label>
                  <Select
                    value={formData.partnerType}
                    onValueChange={(v) => setFormData((p) => ({ ...p, partnerType: v as string }))}
                  >
                    <SelectTrigger id="partner-type">
                      <SelectValue placeholder="Selecione o tipo" />
                    </SelectTrigger>
                    <SelectContent>
                      {PARTNER_TYPE_OPTIONS.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="partner-message">Mensagem *</Label>
                  <Textarea
                    id="partner-message"
                    value={formData.message}
                    onChange={(e) => setFormData((p) => ({ ...p, message: e.target.value }))}
                    placeholder="Conte sobre o evento, data, público estimado..."
                    rows={4}
                    required
                  />
                </div>
                <Button
                  type="submit"
                  className="w-full border-brand bg-brand text-brand-foreground hover:bg-brand-hover"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? 'Enviando...' : 'Quero ser um evento parceiro'}
                </Button>
              </form>
            </CardContent>
          </Card>
        </section>

        <p className="mx-auto mt-8 flex max-w-xl items-start gap-2 text-sm text-muted-foreground sm:items-center">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand sm:mt-0" aria-hidden />
          <span>
            Também atendemos fotógrafos e agências que desejam escalar a distribuição — use o tipo
            correspondente no formulário.
          </span>
        </p>
      </main>
    </PageShell>
  );
}
