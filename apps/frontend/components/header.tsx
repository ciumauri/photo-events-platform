"use client"

import { useEffect, useState, type ReactNode } from "react"
import Link from "next/link"
import { useTheme } from "next-themes"
import { toast } from "@/lib/utils/toast"
import { useAuth } from "@/lib/contexts/auth-context"
import { useCart } from "@/lib/contexts/cart-context"
import { deleteAccount } from "@/lib/api/auth"
import { navigateToCheckout, navigateToHome } from "@/lib/window-navigation"
import type { Album } from "@/lib/types"
import { cn } from "@/lib/utils"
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
import {
  Camera,
  Menu,
  X,
  ImageIcon,
  LogOut,
  LayoutDashboard,
  Sun,
  Moon,
  ShoppingCart,
  Shield,
  Sparkles,
  FolderOpen,
  Mail,
  UserX,
  CreditCard,
} from "lucide-react"

const navLinkClass =
  "flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-1.5 py-1 text-xs transition-colors hover:text-brand xl:px-0 xl:text-sm"

function HeaderNavLink({
  href,
  label,
  icon,
  className,
  onClick,
  variant = "desktop",
}: {
  href: string
  label: string
  icon: ReactNode
  className?: string
  onClick?: () => void
  variant?: "desktop" | "mobile"
}) {
  const isMobile = variant === "mobile"
  return (
    <Link
      href={href}
      title={label}
      onClick={onClick}
      className={cn(
        isMobile
          ? "flex w-full cursor-pointer items-center gap-2 rounded-md px-2.5 py-2 text-sm font-medium text-muted-foreground hover:bg-secondary hover:text-brand"
          : cn(navLinkClass, "text-muted-foreground"),
        className,
      )}
    >
      {icon}
      <span className={isMobile ? undefined : "max-xl:sr-only"}>{label}</span>
    </Link>
  )
}

/** Evita mismatch de hidratação: `resolvedTheme` só existe no cliente (next-themes). */
function ThemeToggleButton({
  className = "h-9 w-9 shrink-0",
  iconClassName = "h-4 w-4",
}: {
  className?: string
  iconClassName?: string
}) {
  const { resolvedTheme, setTheme } = useTheme()
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  if (!mounted) {
    return (
      <Button
        type="button"
        variant="outline"
        size="icon"
        className={className}
        aria-label="Alternar tema"
        suppressHydrationWarning
      >
        <Moon className={cn(iconClassName, "opacity-60")} aria-hidden />
      </Button>
    )
  }

  const isDark = resolvedTheme === "dark"
  return (
    <Button
      type="button"
      variant="outline"
      size="icon"
      className={className}
      aria-label={isDark ? "Ativar tema claro" : "Ativar tema escuro"}
      onClick={() => setTheme(isDark ? "light" : "dark")}
    >
      {isDark ? <Sun className={iconClassName} /> : <Moon className={iconClassName} />}
    </Button>
  )
}

export function Header() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [deleteAccountOpen, setDeleteAccountOpen] = useState(false)
  const { theme, setTheme } = useTheme()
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

  const closeMobileMenu = () => setMobileMenuOpen(false)

  const handleCheckout = () => {
    if (cart.length === 0) {
      toast.error("Carrinho vazio", {
        description: "Adicione fotos ao carrinho antes de finalizar a compra.",
      })
      return
    }

    const albumsMap = new Map<string, { album: Album; photoIds: string[] }>()

    cart.forEach((item) => {
      const albumId = item.album.id
      if (!albumsMap.has(albumId)) {
        albumsMap.set(albumId, { album: item.album, photoIds: [] })
      }
      albumsMap.get(albumId)!.photoIds.push(item.photo.id)
    })

    if (albumsMap.size === 1) {
      const [albumId, { photoIds }] = Array.from(albumsMap.entries())[0]
      const itemsParam = photoIds.join(",")
      setCartOpen(false)
      navigateToCheckout(albumId, itemsParam)
    } else {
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
      <div className="mx-auto flex h-14 max-w-7xl items-center gap-2 px-3 sm:px-4 lg:h-16 lg:gap-3 lg:px-6 xl:px-8">
        <Link href="/albuns" className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <Camera className="h-6 w-6 shrink-0 text-brand sm:h-7 sm:w-7" />
          <span className="text-base font-semibold tracking-tight sm:text-xl">Registraaê</span>
        </Link>

        {/* Desktop / tablet largo: ícones até xl; texto completo em xl+ */}
        <div className="hidden min-w-0 flex-1 items-center justify-between gap-2 lg:flex xl:gap-4">
          <nav className="flex min-w-0 flex-1 flex-nowrap items-center justify-center gap-0.5 overflow-hidden sm:gap-1 xl:gap-4">
            <HeaderNavLink
              href="/albuns"
              label="Álbuns"
              icon={<ImageIcon className="h-4 w-4 shrink-0 xl:h-3.5 xl:w-3.5" />}
            />
            <HeaderNavLink
              href="/photo-ai-tutorial"
              label="Melhorar com IA"
              className="text-brand hover:text-brand"
              icon={<Sparkles className="h-4 w-4 shrink-0 text-brand xl:h-3.5 xl:w-3.5" />}
            />
            <HeaderNavLink
              href="/planos"
              label="Planos"
              icon={<CreditCard className="h-4 w-4 shrink-0 xl:h-3.5 xl:w-3.5" />}
            />
            {isPhotographer ? (
              <>
                <HeaderNavLink
                  href="/dashboard"
                  label="Dashboard"
                  icon={<LayoutDashboard className="h-4 w-4 shrink-0 xl:h-3.5 xl:w-3.5" />}
                />
                <HeaderNavLink
                  href="/meus-albuns"
                  label="Meus álbuns"
                  icon={<FolderOpen className="h-4 w-4 shrink-0 xl:h-3.5 xl:w-3.5" />}
                />
              </>
            ) : (
              <HeaderNavLink
                href="/minhas-fotos"
                label="Minhas fotos"
                icon={<ImageIcon className="h-4 w-4 shrink-0 xl:h-3.5 xl:w-3.5" />}
              />
            )}
            <HeaderNavLink
              href="/suporte"
              label="Suporte"
              icon={<Mail className="h-4 w-4 shrink-0 xl:h-3.5 xl:w-3.5" />}
            />
            {isAdmin && (
              <HeaderNavLink
                href="/admin"
                label="Admin"
                icon={<Shield className="h-4 w-4 shrink-0 xl:h-3.5 xl:w-3.5" />}
              />
            )}
          </nav>

          <div className="flex shrink-0 items-center gap-1.5 xl:gap-3">
            <Button
              variant="ghost"
              size="sm"
              className="relative h-9 shrink-0 gap-1.5 px-2 hover:text-brand xl:gap-2 xl:px-3"
              onClick={() => setCartOpen(true)}
              aria-label="Carrinho"
              title="Carrinho"
            >
              <ShoppingCart className="h-5 w-5 shrink-0" />
              <span className="max-xl:sr-only">Carrinho</span>
              {cartCount > 0 && (
                <Badge className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-brand p-0 text-xs text-white">
                  {cartCount}
                </Badge>
              )}
            </Button>

            {isLoggedIn ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="relative h-9 w-9 shrink-0 rounded-full">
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
                      <AvatarFallback className="bg-brand text-sm text-white">
                        {userName.charAt(0).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex min-w-0 flex-col space-y-1 leading-none">
                      <p className="truncate font-medium">{userName}</p>
                    </div>
                  </div>
                  {showPhotographerStyleProfile ? (
                    <>
                      <DropdownMenuSeparator />
                      <div className="flex items-center justify-between px-2 py-1.5">
                        <div className="flex items-center gap-2">
                          {theme === "dark" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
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
              <div className="flex shrink-0 items-center gap-1.5 xl:gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-9 shrink-0 px-2 text-xs hover:text-brand xl:px-3 xl:text-sm"
                  asChild
                >
                  <Link href="/login">Entrar</Link>
                </Button>
                <Button size="sm" className="h-9 shrink-0 px-2.5 text-xs xl:px-3 xl:text-sm" asChild>
                  <Link href="/cadastro">Cadastrar</Link>
                </Button>
                <ThemeToggleButton />
              </div>
            )}
          </div>
        </div>

        <Button
          variant="ghost"
          size="icon"
          className="ml-auto h-9 w-9 shrink-0 lg:hidden"
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          aria-label={mobileMenuOpen ? "Fechar menu" : "Abrir menu"}
        >
          {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </Button>
      </div>

      {mobileMenuOpen && (
        <div className="border-t border-border bg-background lg:hidden">
          <div className="space-y-0.5 px-3 py-2.5">
            <Button
              variant="ghost"
              className="h-9 w-full cursor-pointer justify-start rounded-md px-2.5 text-sm font-medium text-muted-foreground hover:bg-secondary hover:text-brand"
              onClick={() => {
                setCartOpen(true)
                closeMobileMenu()
              }}
            >
              <ShoppingCart className="mr-2 h-3.5 w-3.5 shrink-0" />
              Carrinho
              {cartCount > 0 && (
                <Badge className="ml-2 bg-brand px-1.5 text-[10px] text-white">{cartCount}</Badge>
              )}
            </Button>

            <HeaderNavLink
              variant="mobile"
              href="/albuns"
              label="Álbuns"
              icon={<ImageIcon className="h-3.5 w-3.5 shrink-0" />}
              onClick={closeMobileMenu}
            />
            <HeaderNavLink
              variant="mobile"
              href="/photo-ai-tutorial"
              label="Melhorar com IA"
              className="text-brand hover:text-brand"
              icon={<Sparkles className="h-3.5 w-3.5 shrink-0 text-brand" />}
              onClick={closeMobileMenu}
            />
            <HeaderNavLink
              variant="mobile"
              href="/planos"
              label="Planos"
              icon={<CreditCard className="h-3.5 w-3.5 shrink-0" />}
              onClick={closeMobileMenu}
            />
            {showPhotographerStyleProfile ? (
              <>
                <HeaderNavLink
                  variant="mobile"
                  href="/meus-albuns"
                  label="Meus álbuns"
                  icon={<FolderOpen className="h-3.5 w-3.5 shrink-0" />}
                  onClick={closeMobileMenu}
                />
                <HeaderNavLink
                  variant="mobile"
                  href="/dashboard"
                  label="Dashboard"
                  icon={<LayoutDashboard className="h-3.5 w-3.5 shrink-0" />}
                  onClick={closeMobileMenu}
                />
              </>
            ) : (
              <HeaderNavLink
                variant="mobile"
                href="/minhas-fotos"
                label="Minhas fotos"
                icon={<ImageIcon className="h-3.5 w-3.5 shrink-0" />}
                onClick={closeMobileMenu}
              />
            )}
            <HeaderNavLink
              variant="mobile"
              href="/suporte"
              label="Suporte"
              icon={<Mail className="h-3.5 w-3.5 shrink-0" />}
              onClick={closeMobileMenu}
            />
            {isAdmin && (
              <HeaderNavLink
                variant="mobile"
                href="/admin"
                label="Admin"
                icon={<Shield className="h-3.5 w-3.5 shrink-0" />}
                onClick={closeMobileMenu}
              />
            )}
            {!isLoggedIn && (
              <div className="flex flex-col gap-1.5 pt-3">
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-8 flex-1 bg-transparent text-sm hover:text-brand"
                    asChild
                  >
                    <Link href="/login">Entrar</Link>
                  </Button>
                  <ThemeToggleButton className="h-8 w-8 shrink-0" iconClassName="h-3.5 w-3.5" />
                  <Button size="sm" className="h-8 flex-1 text-sm" asChild>
                    <Link href="/cadastro">Cadastrar</Link>
                  </Button>
                </div>
              </div>
            )}
            {isLoggedIn && (
              <Button
                variant="ghost"
                className="mt-3 h-9 w-full cursor-pointer justify-start rounded-md px-2.5 text-sm hover:bg-muted hover:text-brand"
                onClick={logout}
              >
                <LogOut className="mr-2 h-3.5 w-3.5 shrink-0" />
                Sair
              </Button>
            )}
          </div>
        </div>
      )}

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
