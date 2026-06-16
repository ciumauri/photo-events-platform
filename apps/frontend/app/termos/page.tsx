"use client"

import { PageHero } from "@/components/page-hero"
import { PageShell } from "@/components/page-shell"
import { PAGE_MAIN_NARROW_CLASS } from "@/lib/page-layout"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import Link from "next/link"

export default function TermosPage() {
  return (
    <PageShell>
      <PageHero
        size="compact"
        title="Termos de Uso"
        description="Regras e condições para utilizar a plataforma Registraaê."
      />
      <main className={PAGE_MAIN_NARROW_CLASS}>
        <Card>
          <CardHeader>
            <CardTitle className="text-2xl">Termos de Uso</CardTitle>
            <p className="text-sm text-muted-foreground">Última atualização: {new Date().toLocaleDateString("pt-BR")}</p>
          </CardHeader>
          <CardContent className="space-y-6 prose prose-invert max-w-none">
            <section>
              <h2 className="text-xl font-semibold mb-3">1. Aceitação dos Termos</h2>
              <p className="text-muted-foreground">
                Ao acessar e usar a plataforma Registraaê, você concorda em cumprir e estar vinculado aos seguintes termos e condições de uso. 
                Se você não concorda com alguma parte destes termos, não deve usar nosso serviço.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-3">2. Descrição do Serviço</h2>
              <p className="text-muted-foreground">
                O Registraaê é uma plataforma que permite a compra e download de fotos de álbuns. 
                Fotógrafos podem criar álbuns e fazer upload de fotos, enquanto clientes podem buscar, 
                visualizar e comprar fotos dos álbuns.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-3">3. Cadastro e Conta</h2>
              <div className="space-y-2 text-muted-foreground">
                <p>
                  <strong className="text-foreground">3.1.</strong> Para usar determinadas funcionalidades, você precisa criar uma conta fornecendo informações precisas e atualizadas.
                </p>
                <p>
                  <strong className="text-foreground">3.2.</strong> Você é responsável por manter a confidencialidade de suas credenciais de acesso.
                </p>
                <p>
                  <strong className="text-foreground">3.3.</strong> Você é responsável por todas as atividades que ocorrem em sua conta.
                </p>
              </div>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-3">4. Uso do Serviço</h2>
              <div className="space-y-2 text-muted-foreground">
                <p>
                  <strong className="text-foreground">4.1.</strong> Você concorda em usar o serviço apenas para fins legais e de acordo com estes termos.
                </p>
                <p>
                  <strong className="text-foreground">4.2.</strong> É proibido:
                </p>
                <ul className="list-disc list-inside ml-4 space-y-1">
                  <li>Reproduzir, distribuir ou compartilhar fotos compradas sem autorização</li>
                  <li>Usar o serviço para atividades ilegais ou não autorizadas</li>
                  <li>Tentar acessar áreas restritas do sistema</li>
                  <li>Interferir ou interromper o funcionamento do serviço</li>
                </ul>
              </div>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-3">5. Propriedade Intelectual</h2>
              <p className="text-muted-foreground">
                Todas as fotos disponíveis na plataforma são protegidas por direitos autorais. 
                Ao comprar uma foto, você adquire uma licença de uso pessoal, não comercial. 
                A propriedade intelectual permanece com o fotógrafo ou detentor dos direitos autorais.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-3">6. Pagamentos, cancelamentos e reembolsos</h2>
              <div className="space-y-2 text-muted-foreground">
                <p>
                  <strong className="text-foreground">6.1.</strong> Os preços das fotos são definidos pelos fotógrafos e podem variar.
                </p>
                <p>
                  <strong className="text-foreground">6.2.</strong> Todos os pagamentos são processados de forma segura através de nossos parceiros de pagamento (PIX e cartão).
                </p>
                <p>
                  <strong className="text-foreground">6.3.</strong> Compras em rascunho (não pagas) podem ser canceladas pelo cliente em Minhas Fotos enquanto o pagamento não tiver sido iniciado no gateway.
                </p>
                <p>
                  <strong className="text-foreground">6.4.</strong> Após a confirmação do pagamento, o conteúdo digital fica disponível para download. Reembolsos não são automáticos e serão analisados caso a caso pela equipe de suporte, conforme o Código de Defesa do Consumidor e a natureza do produto digital.
                </p>
                <p>
                  <strong className="text-foreground">6.5.</strong> Para cancelamentos, reembolsos ou problemas com pedidos, consulte a{" "}
                  <Link href="/suporte" className="text-primary hover:underline">
                    Central de Ajuda
                  </Link>
                  .
                </p>
              </div>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-3">7. Limitação de Responsabilidade</h2>
              <p className="text-muted-foreground">
                O Registraaê não se responsabiliza por danos diretos, indiretos, incidentais ou consequenciais 
                resultantes do uso ou incapacidade de usar o serviço. Fazemos nossos melhores esforços para manter 
                o serviço funcionando, mas não garantimos disponibilidade ininterrupta.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-3">8. Modificações dos Termos</h2>
              <p className="text-muted-foreground">
                Reservamos o direito de modificar estes termos a qualquer momento. 
                Alterações significativas serão comunicadas aos usuários. 
                O uso continuado do serviço após as alterações constitui aceitação dos novos termos.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-3">9. Contato</h2>
              <p className="text-muted-foreground">
                Para questões sobre estes termos, entre em contato através da nossa{" "}
                <Link href="/suporte" className="text-primary hover:underline">
                  página de suporte
                </Link>
                .
              </p>
            </section>
          </CardContent>
        </Card>
      </main>
    </PageShell>
  )
}
