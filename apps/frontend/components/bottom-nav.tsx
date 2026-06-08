"use client"

import { useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { Home, Search, ShoppingCart, ImageIcon, Calendar, Menu } from "lucide-react"
import { cn } from "@/lib/utils"
import { useCart } from "@/lib/contexts/cart-context"
import { useAuth } from "@/lib/contexts/auth-context"
import { MobileNavMenu } from "@/components/mobile-nav-menu"
import { ALBUMS_HOME_PATH } from "@/lib/routes"
import { PAGE_CONTENT_MAX_CLASS, PAGE_GUTTER_CLASS } from "@/lib/page-layout"

export function BottomNav() {
  const pathname = usePathname()
  const { cartCount, setCartOpen } = useCart()
  const { user } = useAuth()
  const [menuOpen, setMenuOpen] = useState(false)
  const userRole = user?.role?.toUpperCase()
  const isPhotographer = userRole === 'PHOTOGRAPHER'

  const itemBase =
    "flex flex-col items-center justify-center gap-1 py-2 text-[10px] leading-none transition-colors"
  const active = "text-foreground"
  const inactive = "text-muted-foreground"

  const homeHref = isPhotographer ? "/meus-albuns" : ALBUMS_HOME_PATH
  const isActive = (href: string) =>
    href === ALBUMS_HOME_PATH ? pathname === ALBUMS_HOME_PATH : pathname?.startsWith(href)
  const isHomeActive = isPhotographer ? pathname === "/meus-albuns" : pathname === ALBUMS_HOME_PATH

  return (
    <>
      <nav className="fixed bottom-0 left-0 right-0 z-50 border-t border-border bg-background/95 backdrop-blur supports-backdrop-filter:bg-background/70 lg:hidden">
        <div className={cn("mx-auto grid w-full grid-cols-5", PAGE_CONTENT_MAX_CLASS, PAGE_GUTTER_CLASS)}>
          <Link href={homeHref} className={cn(itemBase, isHomeActive ? active : inactive)} aria-label={isPhotographer ? "Meus álbuns" : "Home"}>
            <Home className="h-5 w-5" />
            {isPhotographer ? "Álbuns" : "Home"}
          </Link>

          <Link href={`${ALBUMS_HOME_PATH}?focus=search`} className={cn(itemBase, inactive)} aria-label="Buscar">
            <Search className="h-5 w-5" />
            Buscar
          </Link>

          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className={cn(itemBase, "relative", cartCount > 0 ? active : inactive)}
            aria-label="Carrinho"
          >
            <ShoppingCart className="h-5 w-5" />
            Carrinho
            {cartCount > 0 && (
              <span className="absolute right-5 top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-brand text-[9px] font-semibold text-white">
                {cartCount}
              </span>
            )}
          </button>

          {isPhotographer ? (
            <Link
              href="/meus-albuns"
              className={cn(itemBase, isActive("/meus-albuns") ? active : inactive)}
              aria-label="Meus álbuns"
            >
              <Calendar className="h-5 w-5" />
              Álbuns
            </Link>
          ) : (
            <Link
              href="/minhas-fotos"
              className={cn(itemBase, isActive("/minhas-fotos") ? active : inactive)}
              aria-label="Minhas Fotos"
            >
              <ImageIcon className="h-5 w-5" />
              Fotos
            </Link>
          )}

          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            className={cn(itemBase, menuOpen ? active : inactive)}
            aria-label="Abrir menu"
          >
            <Menu className="h-5 w-5" />
            Opções
          </button>
        </div>
      </nav>

      <MobileNavMenu open={menuOpen} onOpenChange={setMenuOpen} />
    </>
  )
}
