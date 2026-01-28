"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { Home, Search, ShoppingCart, ImageIcon, Menu } from "lucide-react"
import { cn } from "@/lib/utils"
import { useCart } from "@/lib/contexts/cart-context"

export function BottomNav() {
  const pathname = usePathname()
  const { cartCount, setCartOpen } = useCart()

  const itemBase =
    "flex flex-col items-center justify-center gap-1 py-2 text-[10px] leading-none transition-colors"
  const active = "text-foreground"
  const inactive = "text-muted-foreground"

  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname?.startsWith(href))

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 border-t border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/70 sm:hidden">
      <div className="mx-auto grid max-w-7xl grid-cols-5 px-2">
        <Link href="/" className={cn(itemBase, isActive("/") ? active : inactive)} aria-label="Home">
          <Home className="h-5 w-5" />
          Home
        </Link>

        <Link href="/?focus=search" className={cn(itemBase, inactive)} aria-label="Buscar">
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
            <span className="absolute right-5 top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-accent text-[9px] font-semibold text-accent-foreground">
              {cartCount}
            </span>
          )}
        </button>

        <Link
          href="/minhas-fotos"
          className={cn(itemBase, isActive("/minhas-fotos") ? active : inactive)}
          aria-label="Minhas fotos"
        >
          <ImageIcon className="h-5 w-5" />
          Fotos
        </Link>

        <Link href="/suporte" className={cn(itemBase, isActive("/suporte") ? active : inactive)} aria-label="Menu">
          <Menu className="h-5 w-5" />
          Menu
        </Link>
      </div>
    </nav>
  )
}

