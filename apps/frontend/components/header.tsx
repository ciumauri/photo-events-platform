"use client"

import { useState } from "react"
import Link from "next/link"
import { useTheme } from "next-themes"
import { toast } from "@/lib/utils/toast"
import { useAuth } from "@/lib/contexts/auth-context"
import { useCart } from "@/lib/contexts/cart-context"
import { deleteAccount } from "@/lib/api/auth"
import { navigateToCheckout, navigateToHome } from "@/lib/window-navigation"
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
import { ConfirmDialog } from "@/components/confirm-dialog"
import { Camera, Menu, X, ImageIcon, LogOut, LayoutDashboard, Sun, Moon, ShoppingCart, Shield, Sparkles, FolderOpen, Mail, UserX, CreditCard } from "lucide-react"

export function Header() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [deleteAccountOpen, setDeleteAccountOpen] = useState(false)
  const { theme, setTheme, resolvedTheme } = useTheme()
  const { user, logout, isLoading } = useAuth()
  const { cart, cartOpen, setCartOpen, cartCount, removeFromCart, cartTotal } = useCart()

  const isLoggedIn = !!user
  const isPhotographer = user?.role === "PHOTOGRAPHER"
  const isAdmin = user?.role === "ADMIN"
  /** Menu de perfil com tema e álbuns (fotógrafo e admin). */
  const showPhotographerStyleProfile = isPhotographer || isAdmin
  const hasAiAccess = user?.plan != null && user.plan !== "FREE"
  const userName = user?.email?.split("@")[0] || ""
  const profileImageUrl = user?.badge_image_url || user?.avatar || undefined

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
      navigateToCheckout(albumId, itemsParam)
    } else {
      // Múltiplos álbuns - passar via state ou criar uma página de resumo
      // Por enquanto, vamos usar o primeiro álbum
      const [albumId, { photoIds }] = Array.from(albumsMap.entries())[0]
      const itemsParam = photoIds.join(",")
      setCartOpen(false)
      navigateToCheckout(albumId, itemsParam)
      toast.info("Múltiplos álbuns", {
        description: "Por enquanto, apenas o primeiro álbum será processado.",
      })
    }
  }

  return (
    <header className="sticky top-0 z-50 border-b border-border bg-background/95 backdrop-blur supports-backdrop-filter:bg-background/60">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/albuns" className="flex items-center gap-2">
          <Camera className="h-7 w-7 text-brand" />
          <span className="text-xl font-semibold tracking-tight">Registraaê</span>
        </Link>

        {/* Desktop Navigation */}
        <nav className="hidden items-center gap-5 md:flex">
          <Link href="/albuns" className="flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-brand cursor-pointer">
            <ImageIcon className="h-3.5 w-3.5 shrink-0" />
            Álbuns
          </Link>
          <Link href="/photo-ai-tutorial" className="flex items-center gap-1.5 text-sm text-brand transition-colors hover:text-brand cursor-pointer">
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-brand" />
            Melhorar com IA
          </Link>
          <Link href="/planos" className="flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-brand cursor-pointer">
            <CreditCard className="h-3.5 w-3.5 shrink-0" />
            Planos
          </Link>
          {isPhotographer ? (
            <>
              <Link href="/dashboard" className="flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-brand cursor-pointer">
                <LayoutDashboard className="h-3.5 w-3.5 shrink-0" />
                Dashboard
              </Link>
              <Link href="/meus-albuns" className="flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-brand cursor-pointer">
                <FolderOpen className="h-3.5 w-3.5 shrink-0" />
                Meus álbuns
              </Link>
            </>
          ) : (
            <Link href="/minhas-fotos" className="flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-brand cursor-pointer">
              <ImageIcon className="h-3.5 w-3.5 shrink-0" />
              Minhas fotos
            </Link>
          )}
          <Link href="/suporte" className="flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-brand cursor-pointer">
            <Mail className="h-3.5 w-3.5 shrink-0" />
            Suporte
          </Link>
          {isAdmin && (
            <Link href="/admin" className="flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-brand cursor-pointer">
              <Shield className="h-3.5 w-3.5 shrink-0" />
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
            className="relative gap-2 hover:text-brand"
            onClick={() => setCartOpen(true)}
            aria-label="Carrinho"
          >
            <ShoppingCart className="h-5 w-5" />
            <span className="hidden sm:inline">Carrinho</span>
            {cartCount > 0 && (
              <Badge
                className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-brand text-white p-0 text-xs"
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
                    <AvatarImage src={profileImageUrl} alt={userName} />
                    <AvatarFallback className="bg-brand text-white">
                      {userName.charAt(0).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-56" align="end">
                <div className="flex items-center gap-2 p-2">
                  <Avatar className="h-9 w-9 shrink-0">
                    <AvatarImage src={profileImageUrl} alt={userName} />
                    <AvatarFallback className="bg-brand text-white text-sm">
                      {userName.charAt(0).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex flex-col space-y-1 leading-none">
                    <p className="truncate font-medium">{userName}</p>
                  </div>
                </div>
                {showPhotographerStyleProfile ? (
                  <>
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
                    <DropdownMenuItem asChild>
                      <Link href="/dashboard" className="flex items-center">
                        <LayoutDashboard className="mr-2 h-4 w-4" />
                        Dashboard
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link href="/meus-albuns" className="flex items-center">
                        <FolderOpen className="mr-2 h-4 w-4" />
                        Meus álbuns
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link href="/planos" className="flex items-center">
                        <CreditCard className="mr-2 h-4 w-4" />
                        Planos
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

                {!isAdmin && (
                  <DropdownMenuItem onClick={() => setDeleteAccountOpen(true)}>
                    <UserX className="mr-2 h-4 w-4" />
                    Excluir minha conta
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem onClick={logout}>
                  <LogOut className="mr-2 h-4 w-4" />
                  Sair
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="sm" className="hover:text-brand" asChild>
                <Link href="/login">Entrar</Link>
              </Button>
              <Button size="sm" asChild>
                <Link href="/cadastro">Cadastrar</Link>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="h-9 w-9 shrink-0"
                aria-label={
                  resolvedTheme === "dark" ? "Ativar tema claro" : "Ativar tema escuro"
                }
                onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
              >
                {resolvedTheme === "dark" ? (
                  <Sun className="h-4 w-4" />
                ) : (
                  <Moon className="h-4 w-4" />
                )}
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
          <div className="space-y-0.5 px-3 py-2.5">
            <Button
              variant="ghost"
              className="w-full justify-start h-9 text-sm font-medium text-muted-foreground hover:bg-secondary hover:text-brand rounded-md px-2.5 cursor-pointer"
              onClick={() => {
                setCartOpen(true)
                setMobileMenuOpen(false)
              }}
            >
              <ShoppingCart className="mr-2 h-3.5 w-3.5 shrink-0" />
              Carrinho
              {cartCount > 0 && (
                <Badge className="ml-2 bg-brand text-white text-[10px] px-1.5">
                  {cartCount}
                </Badge>
              )}
            </Button>

            <Link
              href="/albuns"
              className="flex items-center gap-2 rounded-md px-2.5 py-2 text-sm font-medium text-muted-foreground hover:bg-secondary hover:text-brand cursor-pointer"
              onClick={() => setMobileMenuOpen(false)}
            >
              <ImageIcon className="h-3.5 w-3.5 shrink-0" />
              Álbuns
            </Link>
            <Link
              href="/photo-ai-tutorial"
              className="flex items-center gap-2 rounded-md px-2.5 py-2 text-sm font-medium text-brand hover:bg-secondary hover:text-brand cursor-pointer"
              onClick={() => setMobileMenuOpen(false)}
            >
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-brand" />
              Melhorar com IA
            </Link>
            <Link
              href="/planos"
              className="flex items-center gap-2 rounded-md px-2.5 py-2 text-sm font-medium text-muted-foreground hover:bg-secondary hover:text-brand cursor-pointer"
              onClick={() => setMobileMenuOpen(false)}
            >
              <CreditCard className="h-3.5 w-3.5 shrink-0" />
              Planos
            </Link>
            {showPhotographerStyleProfile ? (
              <>
                <Link
                  href="/meus-albuns"
                  className="flex items-center gap-2 rounded-md px-2.5 py-2 text-sm font-medium text-muted-foreground hover:bg-secondary hover:text-brand cursor-pointer"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <FolderOpen className="h-3.5 w-3.5 shrink-0" />
                  Meus álbuns
                </Link>
                <Link
                  href="/dashboard"
                  className="flex items-center gap-2 rounded-md px-2.5 py-2 text-sm font-medium text-muted-foreground hover:bg-secondary hover:text-brand cursor-pointer"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <LayoutDashboard className="h-3.5 w-3.5 shrink-0" />
                  Dashboard
                </Link>
              </>
            ) : (
              <Link
                href="/minhas-fotos"
                className="flex items-center gap-2 rounded-md px-2.5 py-2 text-sm font-medium text-muted-foreground hover:bg-secondary hover:text-brand cursor-pointer"
                onClick={() => setMobileMenuOpen(false)}
              >
                <ImageIcon className="h-3.5 w-3.5 shrink-0" />
                Minhas fotos
              </Link>
            )}
            <Link
              href="/suporte"
              className="flex items-center gap-2 rounded-md px-2.5 py-2 text-sm font-medium text-muted-foreground hover:bg-secondary hover:text-brand cursor-pointer"
              onClick={() => setMobileMenuOpen(false)}
            >
              <Mail className="h-3.5 w-3.5 shrink-0" />
              Suporte
            </Link>
            {isAdmin && (
              <Link
                href="/admin"
                className="flex items-center gap-2 rounded-md px-2.5 py-2 text-sm font-medium text-muted-foreground hover:bg-secondary hover:text-brand cursor-pointer"
                onClick={() => setMobileMenuOpen(false)}
              >
                <Shield className="h-3.5 w-3.5 shrink-0" />
                Admin
              </Link>
            )}
            {!isLoggedIn && (
              <div className="flex flex-col gap-1.5 pt-3">
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-8 flex-1 text-sm bg-transparent hover:text-brand"
                    asChild
                  >
                    <Link href="/login">Entrar</Link>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="h-8 w-8 shrink-0"
                    aria-label={
                      resolvedTheme === "dark" ? "Ativar tema claro" : "Ativar tema escuro"
                    }
                    onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
                  >
                    {resolvedTheme === "dark" ? (
                      <Sun className="h-3.5 w-3.5" />
                    ) : (
                      <Moon className="h-3.5 w-3.5" />
                    )}
                  </Button>
                  <Button size="sm" className="h-8 flex-1 text-sm" asChild>
                    <Link href="/cadastro">Cadastrar</Link>
                  </Button>
                </div>
              </div>
            )}
            {isLoggedIn && (
              <Button
                variant="ghost"
                className="mt-3 w-full justify-start h-9 text-sm rounded-md px-2.5 cursor-pointer hover:bg-muted hover:text-brand"
                onClick={logout}
              >
                <LogOut className="mr-2 h-3.5 w-3.5 shrink-0" />
                Sair
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Confirmação de exclusão de conta (LGPD) */}
      <ConfirmDialog
        open={deleteAccountOpen}
        onOpenChange={setDeleteAccountOpen}
        title="Excluir minha conta"
        description="Tem certeza? Sua conta será desativada e você não poderá mais fazer login. Por política de privacidade (LGPD), os dados são mantidos de forma anônima para fins legais e remarketing. Esta ação não pode ser desfeita."
        confirmText="Excluir conta"
        cancelText="Cancelar"
        variant="destructive"
        onConfirm={async () => {
          try {
            await deleteAccount()
            toast.success("Conta excluída")
            navigateToHome()
          } catch (e) {
            toast.error(e instanceof Error ? e.message : "Erro ao excluir conta")
          }
        }}
      />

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
