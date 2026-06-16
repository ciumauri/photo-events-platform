"use client"

import Link from "next/link"
import { Heart, Mail } from "lucide-react"
import { SiteLogo } from "@/components/site-logo"
import { ALBUMS_HOME_PATH } from "@/lib/routes"
import { useAuth } from "@/lib/contexts/auth-context"
import { PAGE_CONTENT_MAX_CLASS, PAGE_GUTTER_CLASS } from "@/lib/page-layout"
import { cn } from "@/lib/utils"

export function Footer() {
  const currentYear = new Date().getFullYear()
  const { user } = useAuth()
  const isPhotographer = user?.role === "PHOTOGRAPHER"

  return (
    <footer className="border-t border-border bg-background">
      <div className={cn("mx-auto w-full py-10 sm:py-12", PAGE_CONTENT_MAX_CLASS, PAGE_GUTTER_CLASS)}>
        <div className="grid gap-8 md:grid-cols-4">
          {/* Logo e Descrição */}
          <div className="space-y-4">
            <SiteLogo href={isPhotographer ? "/meus-albuns" : ALBUMS_HOME_PATH} />
            <p className="text-sm text-muted-foreground">
              Sua plataforma para encontrar e comprar fotos de álbuns.
              Momentos especiais capturados para você.
            </p>
          </div>

          {/* Links Rápidos */}
          <div className="space-y-4">
            <h3 className="font-semibold text-foreground">Links Rápidos</h3>
            <nav className="flex flex-col space-y-2">
              <Link href={ALBUMS_HOME_PATH} className="text-sm text-muted-foreground hover:text-brand transition-colors">
                Álbuns
              </Link>
              {isPhotographer ? (
                <>
                  <Link href="/meus-albuns" className="text-sm text-muted-foreground hover:text-brand transition-colors">
                    Meus álbuns
                  </Link>
                  <Link href="/dashboard" className="text-sm text-muted-foreground hover:text-brand transition-colors">
                    Dashboard
                  </Link>
                </>
              ) : (
                <Link href="/minhas-fotos" className="text-sm text-muted-foreground hover:text-brand transition-colors">
                  Minhas Fotos
                </Link>
              )}
              <Link href="/quem-somos" className="text-sm text-muted-foreground hover:text-brand transition-colors">
                Quem somos
              </Link>
              <Link href="/parceiros" className="text-sm text-muted-foreground hover:text-brand transition-colors">
                Parceiros
              </Link>
            </nav>
          </div>

          {/* Suporte */}
          <div className="space-y-4">
            <h3 className="font-semibold text-foreground">Suporte</h3>
            <nav className="flex flex-col space-y-2">
              <Link href="/central-de-ajuda" className="text-sm text-muted-foreground hover:text-brand transition-colors">
                Central de Ajuda
              </Link>
              <Link href="/suporte" className="text-sm text-muted-foreground hover:text-brand transition-colors">
                Contato
              </Link>
              <a
                href="mailto:suporte@registraae.com"
                className="text-sm text-muted-foreground hover:text-brand transition-colors flex items-center gap-2"
              >
                <Mail className="h-4 w-4" />
                suporte@registraae.com
              </a>
            </nav>
          </div>

          {/* Legal */}
          <div className="space-y-4">
            <h3 className="font-semibold text-foreground">Legal</h3>
            <nav className="flex flex-col space-y-2">
              <Link href="/termos" className="text-sm text-muted-foreground hover:text-brand transition-colors">
                Termos de Uso
              </Link>
              <Link href="/privacidade" className="text-sm text-muted-foreground hover:text-brand transition-colors">
                Política de Privacidade
              </Link>
            </nav>
          </div>
        </div>

        {/* Copyright */}
        <div className="mt-8 pt-8 border-t border-border">
          <div className="flex flex-col md:flex-row justify-between items-center gap-4">
            <p className="text-sm text-muted-foreground text-center md:text-left">
              © {currentYear} Registraaê. Todos os direitos reservados.
            </p>
            <div className="flex items-center gap-4 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">Feito com <Heart className="h-4 w-4 text-brand fill-brand shrink-0" /> para capturar seus momentos</span>
            </div>
          </div>
        </div>
      </div>
    </footer>
  )
}
