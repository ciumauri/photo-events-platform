import Link from 'next/link';
import { PageHero } from '@/components/page-hero';
import { PageShell } from '@/components/page-shell';
import { PAGE_MAIN_CLASS } from '@/lib/page-layout';
import { ALBUMS_HOME_PATH } from '@/lib/routes';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Camera,
  Download,
  Shield,
  Search,
  HelpCircle,
  Check,
  X,
  Users,
} from 'lucide-react';
import { cn } from '@/lib/utils';

function SectionLabel({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <p
      className={cn(
        'mb-3 text-xs font-semibold uppercase tracking-widest text-brand',
        className
      )}
    >
      {children}
    </p>
  );
}

function SectionTitle({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <h2
      className={`text-balance text-2xl font-bold leading-tight tracking-tight text-foreground sm:text-3xl lg:text-4xl ${className}`}
    >
      {children}
    </h2>
  );
}

const MOMENTOS = [
  { emoji: '🏃', label: 'Corrida e maratona' },
  { emoji: '🎉', label: 'Festas e formaturas' },
  { emoji: '⚽', label: 'Esportes e torneios' },
  { emoji: '🎓', label: 'Eventos universitários' },
  { emoji: '💼', label: 'Corporativo' },
  { emoji: '📸', label: 'Ensaios e shows' },
] as const;

const DORES = [
  {
    title: 'O momento passa, a foto some',
    description:
      'Você corre, dança, comemora — e dias depois nem lembra que existiam fotógrafos profissionais no evento.',
  },
  {
    title: 'O álbum sem endereço',
    description:
      'Grupos de WhatsApp, links perdidos, perfis espalhados. Ninguém centralizou onde comprar ou baixar.',
  },
  {
    title: 'A ansiedade de não achar',
    description:
      'Não é falta de interesse. É falta de um lugar único, confiável e rápido para encontrar a sua foto.',
  },
  {
    title: 'O fotógrafo sem vitrine',
    description:
      'Quem faz o trabalho pesado merece vender com autonomia — sem depender só de mensagem no direct.',
  },
] as const;

const COMPARISON = [
  { label: 'Mostra fotos do evento', outros: true, nos: true },
  { label: 'Busca por nome ou local', outros: false, nos: true },
  { label: 'Pagamento e download na hora', outros: false, nos: true },
  { label: 'Vitrine para o fotógrafo vender', outros: false, nos: true },
  { label: 'Proteção da imagem do criador', outros: false, nos: true },
] as const;

const PASSOS = [
  {
    step: '01',
    title: 'O fotógrafo publica',
    description: 'Álbuns organizados por evento, categoria ou horário — com preço e controle total.',
  },
  {
    step: '02',
    title: 'Você encontra',
    description: 'Busca na home, filtro por tipo de evento ou link direto do organizador.',
  },
  {
    step: '03',
    title: 'Pagou, baixou',
    description: 'Pix ou cartão. Arquivo em alta resolução na hora, sem burocracia.',
  },
] as const;

const PILARES = [
  {
    icon: Camera,
    title: 'Valorização da Fotografia',
    description:
      'O trabalho do fotógrafo profissional move o nosso ecossistema. Ferramentas para vender com autonomia e preço justo.',
  },
  {
    icon: Download,
    title: 'Download Instantâneo e Seguro',
    description:
      'Busca simplificada e pagamento integrado. Pagou, baixou — sem espera e sem surpresa.',
  },
  {
    icon: Shield,
    title: 'Proteção e Confiança',
    description:
      'Propriedade intelectual dos criadores e segurança dos compradores. Transações protegidas no nosso DNA.',
  },
] as const;

const FAQ = [
  {
    q: 'O RegistraAê é só para fotógrafos?',
    a: 'Não. Fotógrafos vendem; participantes e familiares compram. Cada um com a experiência certa para o seu papel.',
  },
  {
    q: 'Preciso criar conta para buscar fotos?',
    a: 'Você pode explorar álbuns livremente. Para comprar e baixar, o cadastro é rápido e seguro.',
  },
  {
    q: 'Como o fotógrafo recebe?',
    a: 'Vendas integradas à plataforma, com transparência sobre pedidos e valores conforme o plano escolhido.',
  },
  {
    q: 'Funciona para qualquer tipo de evento?',
    a: 'Sim — esportes, festas, shows, corporativos e mais. O que importa é ter fotos profissionais disponíveis para venda.',
  },
] as const;

export default function QuemSomosPage() {
  return (
    <PageShell>
      <PageHero
        size="standard"
        title={
          <>
            Você viveu o momento.
            <br />
            Mas sabe onde estão as <span className="text-brand">fotos</span>?
          </>
        }
        description="Não é mais um álbum perdido no WhatsApp. É a ponte entre quem registra e quem quer guardar para sempre."
      />

      <main className={PAGE_MAIN_CLASS}>
        {/* Para quem */}
        <section>
          <SectionLabel>Para quem é</SectionLabel>
          <p className="max-w-2xl text-muted-foreground">
            O RegistraAê ajuda em qualquer momento em que fotos profissionais fazem parte da história.
          </p>
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {MOMENTOS.map(({ emoji, label }) => (
              <div
                key={label}
                className="flex flex-col items-center gap-2 rounded-xl border border-border bg-card px-3 py-4 text-center transition-colors hover:border-brand/30"
              >
                <span className="text-2xl" aria-hidden>
                  {emoji}
                </span>
                <span className="text-xs font-medium leading-snug text-foreground sm:text-sm">
                  {label}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* O problema */}
        <section className="mt-20 rounded-xl border border-border bg-primary px-6 py-10 text-primary-foreground sm:px-10 sm:py-14">
          <SectionLabel className="text-brand">O problema</SectionLabel>
          <SectionTitle className="text-primary-foreground">
            Você estava lá.
            <br />
            As fotos continuam <span className="text-brand">invisíveis</span>.
          </SectionTitle>
          <p className="mt-4 max-w-2xl text-sm text-primary-foreground/80 sm:text-base">
            Você viu os fotógrafos no evento. Depois, silêncio — nenhum lugar claro para achar, comprar
            e baixar o que é seu.
          </p>
          <div className="mt-10 grid gap-4 sm:grid-cols-2">
            {DORES.map(({ title, description }) => (
              <div
                key={title}
                className="rounded-lg border border-primary-foreground/15 bg-primary-foreground/5 p-4"
              >
                <h3 className="font-semibold text-primary-foreground">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-primary-foreground/75">{description}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Manifesto */}
        <section className="mx-auto mt-20 max-w-3xl space-y-6">
          <SectionLabel>Nossa resposta</SectionLabel>
          <p className="text-base leading-relaxed text-muted-foreground sm:text-lg">
            O RegistraAê nasceu para resolver essa frustração. Criamos a ponte entre a paixão e o
            clique dos fotógrafos e quem viveu o momento — um negócio escalável, seguro e
            extremamente rápido.
          </p>
          <p className="text-base leading-relaxed text-muted-foreground sm:text-lg">
            Para quem fotografa, uma vitrine inteligente. Para quem participou, a certeza de que
            aquele registro não vai se perder.
          </p>
        </section>

        {/* Diferencial */}
        <section className="mt-20">
          <SectionLabel>Diferencial</SectionLabel>
          <SectionTitle>
            Não é mais um grupo
            <br />
            sem <span className="text-brand">destino</span>.
          </SectionTitle>
          <p className="mt-4 max-w-2xl text-muted-foreground">
            Você já tentou achar fotos no Instagram, no drive ou no zap do organizador. Sabe como
            termina.
          </p>

          <div className="mt-8 overflow-hidden rounded-xl border border-border">
            <div className="grid grid-cols-3 gap-px bg-border text-sm">
              <div className="bg-card p-4 font-medium text-muted-foreground" />
              <div className="bg-card p-4 text-center font-medium text-muted-foreground">
                Outras formas
              </div>
              <div className="bg-card p-4 text-center font-semibold text-brand">RegistraAê</div>
              {COMPARISON.map((row) => (
                <div key={row.label} className="contents">
                  <div className="bg-card p-4 text-foreground">{row.label}</div>
                  <div className="flex items-center justify-center bg-card p-4">
                    {row.outros ? (
                      <Check className="h-5 w-5 text-muted-foreground" aria-label="Sim" />
                    ) : (
                      <X className="h-5 w-5 text-muted-foreground/40" aria-label="Não" />
                    )}
                  </div>
                  <div className="flex items-center justify-center bg-brand/5 p-4">
                    <Check className="h-5 w-5 text-brand" aria-label="Sim" />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <p className="mt-6 text-center text-sm font-medium text-foreground sm:text-base">
            E se encontrar e baixar a sua foto levasse{' '}
            <span className="text-brand">minutos</span>, não dias?
          </p>
        </section>

        {/* Como funciona */}
        <section className="mt-20">
          <SectionLabel>Como funciona</SectionLabel>
          <SectionTitle>
            Três passos.
            <br />
            Uma memória <span className="text-brand">garantida</span>.
          </SectionTitle>
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {PASSOS.map(({ step, title, description }) => (
              <Card key={step} className="border-border">
                <CardHeader>
                  <span className="text-3xl font-bold text-brand">{step}</span>
                  <CardTitle className="text-lg">{title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm leading-relaxed text-muted-foreground">{description}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        {/* Pilares */}
        <section className="mt-20">
          <SectionLabel>Nossos pilares</SectionLabel>
          <SectionTitle className="text-center">
            Cada escolha tem um <span className="text-brand">propósito</span> atrás dela.
          </SectionTitle>
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {PILARES.map(({ icon: Icon, title, description }) => (
              <Card key={title} className="border-border bg-card">
                <CardHeader>
                  <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-full bg-brand/10 text-brand">
                    <Icon className="h-5 w-5" aria-hidden />
                  </div>
                  <CardTitle className="text-lg text-brand">{title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm leading-relaxed text-muted-foreground">{description}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        {/* FAQ */}
        <section className="mt-20">
          <SectionLabel>FAQ</SectionLabel>
          <SectionTitle>Perguntas frequentes</SectionTitle>
          <div className="mt-8 space-y-4">
            {FAQ.map(({ q, a }) => (
              <Card key={q} className="border-border">
                <CardHeader className="pb-2">
                  <CardTitle className="flex items-start gap-2 text-base font-semibold">
                    <HelpCircle className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden />
                    {q}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm leading-relaxed text-muted-foreground">{a}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        {/* CTA */}
        <section className="mt-16 rounded-xl border border-border bg-secondary/60 px-6 py-10 text-center sm:px-10">
          <Badge className="mb-4 bg-brand text-brand-foreground">Comece agora</Badge>
          <p className="text-lg font-medium text-foreground sm:text-xl">
            Seja você o protagonista ou o olhar por trás da câmera, o RegistraAê foi feito para você.
          </p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row sm:gap-4">
            <Button
              asChild
              className="w-full border-brand bg-brand text-brand-foreground hover:bg-brand-hover sm:w-auto"
            >
              <Link href="/cadastro">
                <Camera className="mr-2 h-4 w-4" />
                Quero vender minhas fotos
              </Link>
            </Button>
            <Button asChild variant="outline" className="w-full sm:w-auto">
              <Link href={ALBUMS_HOME_PATH}>
                <Search className="mr-2 h-4 w-4" />
                Buscar um álbum
              </Link>
            </Button>
            <Button asChild variant="ghost" className="w-full sm:w-auto">
              <Link href="/parceiros">
                <Users className="mr-2 h-4 w-4" />
                Sou organizador de evento
              </Link>
            </Button>
          </div>
        </section>
      </main>
    </PageShell>
  );
}
