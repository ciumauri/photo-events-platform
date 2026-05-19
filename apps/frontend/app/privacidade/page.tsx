"use client"

import { PageHero } from "@/components/page-hero"
import { PageShell } from "@/components/page-shell"
import { PAGE_MAIN_NARROW_CLASS } from "@/lib/page-layout"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import Link from "next/link"

export default function PrivacidadePage() {
  return (
    <PageShell>
      <PageHero
        size="compact"
        title="Política de Privacidade"
        description="Como tratamos e protegemos os seus dados (LGPD)."
      />
      <main className={PAGE_MAIN_NARROW_CLASS}>
        <Card>
          <CardHeader>
            <CardTitle className="text-2xl">Política de Privacidade</CardTitle>
            <p className="text-sm text-muted-foreground">Última atualização: {new Date().toLocaleDateString("pt-BR")}</p>
          </CardHeader>
          <CardContent className="space-y-6 prose prose-invert max-w-none">
            <section>
              <h2 className="text-xl font-semibold mb-3">1. Introdução</h2>
              <p className="text-muted-foreground">
                O Registraaê está comprometido em proteger sua privacidade. Esta política descreve como coletamos, 
                usamos, armazenamos e protegemos suas informações pessoais quando você usa nossa plataforma.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-3">2. Informações que Coletamos</h2>
              <div className="space-y-3 text-muted-foreground">
                <div>
                  <strong className="text-foreground">2.1. Informações fornecidas por você:</strong>
                  <ul className="list-disc list-inside ml-4 mt-1 space-y-1">
                    <li>Nome completo</li>
                    <li>Endereço de e-mail</li>
                    <li>Senha (criptografada)</li>
                    <li>Informações de pagamento (processadas por terceiros seguros)</li>
                    <li>Fotos enviadas (para fotógrafos)</li>
                  </ul>
                </div>
                <div>
                  <strong className="text-foreground">2.2. Informações coletadas automaticamente:</strong>
                  <ul className="list-disc list-inside ml-4 mt-1 space-y-1">
                    <li>Endereço IP</li>
                    <li>Tipo de navegador e dispositivo</li>
                    <li>Páginas visitadas e tempo de permanência</li>
                    <li>Cookies e tecnologias similares</li>
                  </ul>
                </div>
              </div>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-3">3. Como Usamos suas Informações</h2>
              <div className="space-y-2 text-muted-foreground">
                <p>Utilizamos suas informações para:</p>
                <ul className="list-disc list-inside ml-4 space-y-1">
                  <li>Fornecer e melhorar nossos serviços</li>
                  <li>Processar transações e pagamentos</li>
                  <li>Enviar notificações sobre pedidos e álbuns</li>
                  <li>Comunicar-nos com você sobre o serviço</li>
                  <li>Garantir a segurança da plataforma</li>
                  <li>Cumprir obrigações legais</li>
                </ul>
              </div>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-3">4. Compartilhamento de Informações</h2>
              <div className="space-y-2 text-muted-foreground">
                <p>
                  <strong className="text-foreground">4.1.</strong> Não vendemos suas informações pessoais a terceiros.
                </p>
                <p>
                  <strong className="text-foreground">4.2.</strong> Podemos compartilhar informações com:
                </p>
                <ul className="list-disc list-inside ml-4 space-y-1">
                  <li>Provedores de serviços de pagamento (para processar transações)</li>
                  <li>Provedores de hospedagem e infraestrutura</li>
                  <li>Autoridades legais quando exigido por lei</li>
                </ul>
              </div>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-3">5. Segurança dos Dados</h2>
              <p className="text-muted-foreground">
                Implementamos medidas de segurança técnicas e organizacionais para proteger suas informações, 
                incluindo criptografia, controles de acesso e monitoramento regular. No entanto, nenhum método 
                de transmissão pela internet é 100% seguro.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-3">6. Seus Direitos</h2>
              <div className="space-y-2 text-muted-foreground">
                <p>De acordo com a LGPD, você tem direito a:</p>
                <ul className="list-disc list-inside ml-4 space-y-1">
                  <li>Acessar suas informações pessoais</li>
                  <li>Corrigir dados incompletos ou desatualizados</li>
                  <li>Solicitar a exclusão de seus dados</li>
                  <li>Revogar seu consentimento</li>
                  <li>Solicitar portabilidade dos dados</li>
                </ul>
                <p className="mt-3">
                  Para exercer esses direitos, entre em contato através da nossa{" "}
                  <Link href="/suporte" className="text-primary hover:underline">
                    página de suporte
                  </Link>
                  .
                </p>
              </div>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-3">7. Cookies</h2>
              <p className="text-muted-foreground">
                Utilizamos cookies e tecnologias similares para melhorar sua experiência, analisar o uso do site 
                e personalizar conteúdo. Você pode gerenciar suas preferências de cookies através das configurações do navegador.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-3">8. Retenção de Dados</h2>
              <p className="text-muted-foreground">
                Mantemos suas informações pessoais apenas pelo tempo necessário para cumprir os propósitos descritos 
                nesta política, a menos que um período de retenção mais longo seja exigido ou permitido por lei.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-3">9. Alterações nesta Política</h2>
              <p className="text-muted-foreground">
                Podemos atualizar esta política de privacidade periodicamente. Notificaremos você sobre mudanças 
                significativas através do e-mail cadastrado ou por meio de aviso na plataforma.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-3">10. Contato</h2>
              <p className="text-muted-foreground">
                Para questões sobre privacidade ou para exercer seus direitos, entre em contato através da nossa{" "}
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
