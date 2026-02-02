"use client"

import { useState } from "react"
import Link from "next/link"
import { useTheme } from "next-themes"
import { toast } from "@/lib/utils/toast"
import { useAuth } from "@/lib/contexts/auth-context"
import { useCart } from "@/lib/contexts/cart-context"
import type { Album } from "@/lib/types"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Switch } from "@/components/ui/switch"
import { Badge } from "@/components/ui/badge"
import { CartSidebar } from "@/components/cart-sidebar"
import { Camera, Menu, X, ImageIcon, LogOut, LayoutDashboard, Sun, Moon, ShoppingCart, Shield, Sparkles } from "lucide-react"

export function Header() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const { theme, setTheme } = useTheme()
  const { user, logout, isLoading } = useAuth()
  const { cart, cartOpen, setCartOpen, cartCount, removeFromCart, cartTotal } = useCart()
  
  const isLoggedIn = !!user
  const isPhotographer = user?.role === "PHOTOGRAPHER"
  const isAdmin = user?.role === "ADMIN"
  const userName = user?.email?.split("@")[0] || ""

  const handleCheckout = () => {
    if (cart.length === 0) {
      toast.error("Carrinho vazio", {
        description: "Adicione fotos ao carrinho antes de finalizar a compra.",
      })
      return
    }

    // Agrupar fotos por álbum
    const albumsMap = new Map<string, { album: Album; photoIds: string[] }>()
    
    cart.forEach((item) => {
      const albumId = item.album.id
      if (!albumsMap.has(albumId)) {
        albumsMap.set(albumId, { album: item.album, photoIds: [] })
      }
      albumsMap.get(albumId)!.photoIds.push(item.photo.id)
    })

    // Se houver apenas um álbum, passar os parâmetros na URL
    if (albumsMap.size === 1) {
      const [albumId, { photoIds }] = Array.from(albumsMap.entries())[0]
      const itemsParam = photoIds.join(",")
      setCartOpen(false)
      window.location.href = `/pagamento?album=${albumId}&items=${itemsParam}`
    } else {
      // Múltiplos álbuns - passar via state ou criar uma página de resumo
      // Por enquanto, vamos usar o primeiro álbum
      const [albumId, { photoIds }] = Array.from(albumsMap.entries())[0]
      const itemsParam = photoIds.join(",")
      setCartOpen(false)
      window.location.href = `/pagamento?album=${albumId}&items=${itemsParam}`
      toast.info("Múltiplos álbuns", {
        description: "Por enquanto, apenas o primeiro álbum será processado.",
      })
    }
  }

  return (
    <header className="sticky top-0 z-50 border-b border-border bg-background/95 backdrop-blur supports-backdrop-filter:bg-background/60">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href={isPhotographer ? "/meus-albuns" : "/albuns"} className="flex items-center gap-2">
          <Camera className="h-7 w-7 text-accent" />
          <span className="text-xl font-semibold tracking-tight">Registraaê</span>
        </Link>

        {/* Desktop Navigation */}
        <nav className="hidden items-center gap-6 md:flex">
          <Link href="/albuns" className="text-sm text-muted-foreground transition-colors hover:text-foreground">
            Álbuns
          </Link>
          {isPhotographer ? (
            <>
              <Link href="/meus-albuns" className="text-sm text-muted-foreground transition-colors hover:text-foreground">
                Meus álbuns
              </Link>
              <Link href="/nano-banana-tutorial" className="text-sm text-muted-foreground transition-colors hover:text-foreground flex items-center gap-1">
                <Sparkles className="h-3.5 w-3.5 text-purple-500" />
                Nano Banana
              </Link>
              <Link href="/dashboard" className="text-sm text-muted-foreground transition-colors hover:text-foreground">
                Dashboard
              </Link>
            </>
          ) : (
            <Link href="/minhas-fotos" className="text-sm text-muted-foreground transition-colors hover:text-foreground">
              Minhas fotos
            </Link>
          )}
          <Link href="/suporte" className="text-sm text-muted-foreground transition-colors hover:text-foreground">
            Contato
          </Link>
          {isAdmin && (
            <Link href="/admin" className="text-sm text-muted-foreground transition-colors hover:text-foreground">
              Admin
            </Link>
          )}
        </nav>

        {/* Desktop User Menu */}
        <div className="hidden items-center gap-4 md:flex">
          {/* Carrinho */}
          <Button
            variant="ghost"
            size="sm"
            className="relative gap-2"
            onClick={() => setCartOpen(true)}
            aria-label="Carrinho"
          >
            <ShoppingCart className="h-5 w-5" />
            <span className="hidden sm:inline">Carrinho</span>
            {cartCount > 0 && (
              <Badge
                className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-accent text-accent-foreground p-0 text-xs"
              >
                {cartCount}
              </Badge>
            )}
          </Button>

          {isLoggedIn ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="relative h-9 w-9 rounded-full">
                  <Avatar className="h-9 w-9">
                    <AvatarImage src="/placeholder.svg" alt={userName} />
                    <AvatarFallback className="bg-accent text-accent-foreground">
                      {userName.charAt(0).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-56" align="end">
                <div className="flex items-center justify-start gap-2 p-2">
                  <div className="flex flex-col space-y-1 leading-none">
                    <p className="font-medium">{userName}</p>
                  </div>
                </div>
                <DropdownMenuSeparator />
                {isPhotographer ? (
                  <>
                    <DropdownMenuItem asChild>
                      <Link href="/meus-albuns" className="flex items-center">
                        <LayoutDashboard className="mr-2 h-4 w-4" />
                        Meus álbuns
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link href="/nano-banana-tutorial" className="flex items-center">
                        <Sparkles className="mr-2 h-4 w-4 text-purple-500" />
                        Como Usar Nano Banana
                      </Link>
                    </DropdownMenuItem>
                  </>
                ) : (
                  <DropdownMenuItem asChild>
                    <Link href="/minhas-fotos" className="flex items-center">
                      <ImageIcon className="mr-2 h-4 w-4" />
                      Minhas Fotos
                    </Link>
                  </DropdownMenuItem>
                )}
                {isAdmin && (
                  <DropdownMenuItem asChild>
                    <Link href="/admin" className="flex items-center">
                      <Shield className="mr-2 h-4 w-4" />
                      Admin
                    </Link>
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <div className="flex items-center justify-between px-2 py-1.5">
                  <div className="flex items-center gap-2">
                    {theme === "dark" ? (
                      <Moon className="h-4 w-4" />
                    ) : (
                      <Sun className="h-4 w-4" />
                    )}
                    <span className="text-sm">Tema escuro</span>
                  </div>
                  <Switch
                    checked={theme === "dark"}
                    onCheckedChange={(checked) => setTheme(checked ? "dark" : "light")}
                  />
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuItem 
                  className="text-destructive focus:text-destructive"
                  onClick={logout}
                >
                  <LogOut className="mr-2 h-4 w-4" />
                  Sair
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="sm" asChild>
                <Link href="/login">Entrar</Link>
              </Button>
              <Button size="sm" asChild>
                <Link href="/cadastro">Cadastrar</Link>
              </Button>
            </div>
          )}
        </div>

        {/* Mobile Menu Button */}
        <Button
          variant="ghost"
          size="icon"
          className="md:hidden"
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
        >
          {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </Button>
      </div>

      {/* Mobile Menu */}
      {mobileMenuOpen && (
        <div className="border-t border-border bg-background md:hidden">
          <div className="space-y-1 px-4 py-3">
            {/* Carrinho no Mobile */}
            <Button
              variant="ghost"
              className="w-full justify-start"
              onClick={() => {
                setCartOpen(true)
                setMobileMenuOpen(false)
              }}
            >
              <ShoppingCart className="mr-2 h-4 w-4" />
              Carrinho
              {cartCount > 0 && (
                <Badge className="ml-2 bg-accent text-accent-foreground">
                  {cartCount}
                </Badge>
              )}
            </Button>

            <Link
              href="/albuns"
              className="block rounded-md px-3 py-2 text-base font-medium text-muted-foreground hover:bg-secondary hover:text-foreground"
              onClick={() => setMobileMenuOpen(false)}
            >
              Álbuns
            </Link>
            {isPhotographer ? (
              <>
                <Link
                  href="/meus-albuns"
                  className="block rounded-md px-3 py-2 text-base font-medium text-muted-foreground hover:bg-secondary hover:text-foreground"
                  onClick={() => setMobileMenuOpen(false)}
                >
Meus álbuns
            </Link>
                <Link
                  href="/dashboard"
                  className="block rounded-md px-3 py-2 text-base font-medium text-muted-foreground hover:bg-secondary hover:text-foreground"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  Dashboard
                </Link>
              </>
            ) : (
              <Link
                href="/minhas-fotos"
                className="block rounded-md px-3 py-2 text-base font-medium text-muted-foreground hover:bg-secondary hover:text-foreground"
                onClick={() => setMobileMenuOpen(false)}
              >
                Minhas fotos
              </Link>
            )}
            <Link
              href="/suporte"
              className="block rounded-md px-3 py-2 text-base font-medium text-muted-foreground hover:bg-secondary hover:text-foreground"
              onClick={() => setMobileMenuOpen(false)}
            >
              Contato
            </Link>
            {isAdmin && (
              <Link
                href="/admin"
                className="block rounded-md px-3 py-2 text-base font-medium text-muted-foreground hover:bg-secondary hover:text-foreground"
                onClick={() => setMobileMenuOpen(false)}
              >
                Admin
              </Link>
            )}
            {!isLoggedIn && (
              <div className="flex flex-col gap-2 pt-4">
                <Button variant="outline" className="w-full bg-transparent" asChild>
                  <Link href="/login">Entrar</Link>
                </Button>
                <Button className="w-full" asChild>
                  <Link href="/cadastro">Cadastrar</Link>
                </Button>
              </div>
            )}
            {isLoggedIn && (
              <Button 
                variant="ghost" 
                className="mt-4 w-full justify-start text-destructive hover:text-destructive"
                onClick={logout}
              >
                <LogOut className="mr-2 h-4 w-4" />
                Sair
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Cart Sidebar */}
      <CartSidebar
        isOpen={cartOpen}
        onClose={() => setCartOpen(false)}
        items={cart}
        onRemoveItem={removeFromCart}
        onCheckout={handleCheckout}
      />
    </header>
  )
}
