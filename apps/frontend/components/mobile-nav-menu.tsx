"use client"

import { useEffect, useState, type ReactNode } from "react"
import Link from "next/link"
import { useTheme } from "next-themes"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"
import { useAuth } from "@/lib/contexts/auth-context"
import { cn } from "@/lib/utils"
import {
  Sparkles,
  CreditCard,
  Mail,
  Shield,
  LayoutDashboard,
  FolderOpen,
  LogOut,
  Sun,
  Moon,
  PartyPopper,
} from "lucide-react"

function MobileNavLink({
  href,
  label,
  icon,
  className,
  onClick,
}: {
  href: string
  label: string
  icon: ReactNode
  className?: string
  onClick?: () => void
}) {
  return (
    <Link
      href={href}
      onClick={onClick}
      className={cn(
        "flex w-full items-center gap-2 rounded-md px-2.5 py-2.5 text-sm font-medium text-muted-foreground hover:bg-secondary hover:text-brand",
        className
      )}
    >
      {icon}
      {label}
    </Link>
  )
}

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

type MobileNavMenuProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function MobileNavMenu({ open, onOpenChange }: MobileNavMenuProps) {
  const { user, logout } = useAuth()
  const userRole = user?.role?.toUpperCase()
  const isLoggedIn = !!user
  const isAdmin = userRole === 'ADMIN'
  const showPhotographerStyleProfile = userRole === 'PHOTOGRAPHER' || isAdmin

  const close = () => onOpenChange(false)

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="rounded-t-2xl px-4 pb-24 pt-4 lg:hidden">
        <SheetHeader className="pb-2 text-left">
          <SheetTitle>Menu</SheetTitle>
        </SheetHeader>
        <nav className="flex flex-col gap-0.5" aria-label="Menu mobile">
          <MobileNavLink
            href="/photo-ai-tutorial"
            label="Melhorar com IA"
            className="font-semibold text-foreground hover:text-brand"
            icon={<Sparkles className="h-4 w-4 shrink-0 text-brand" aria-hidden />}
            onClick={close}
          />
          <MobileNavLink
            href="/planos"
            label="Planos"
            icon={<CreditCard className="h-4 w-4 shrink-0" />}
            onClick={close}
          />
          {showPhotographerStyleProfile && (
            <>
              <MobileNavLink
                href="/meus-eventos"
                label="Meus eventos"
                className="font-semibold text-foreground hover:text-brand"
                icon={<PartyPopper className="h-4 w-4 shrink-0 text-brand" aria-hidden />}
                onClick={close}
              />
              <MobileNavLink
                href="/meus-albuns"
                label="Meus álbuns avulsos"
                icon={<FolderOpen className="h-4 w-4 shrink-0" />}
                onClick={close}
              />
              <MobileNavLink
                href="/dashboard"
                label="Dashboard"
                icon={<LayoutDashboard className="h-4 w-4 shrink-0" />}
                onClick={close}
              />
            </>
          )}
          <MobileNavLink
            href="/suporte"
            label="Suporte"
            icon={<Mail className="h-4 w-4 shrink-0" />}
            onClick={close}
          />
          {isAdmin && (
            <MobileNavLink
              href="/admin"
              label="Admin"
              icon={<Shield className="h-4 w-4 shrink-0" />}
              onClick={close}
            />
          )}
          {!isLoggedIn && (
            <div className="flex flex-col gap-2 border-t border-border pt-3 mt-2">
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" className="h-9 flex-1 bg-transparent" asChild>
                  <Link href="/login" onClick={close}>
                    Entrar
                  </Link>
                </Button>
                <ThemeToggleButton className="h-9 w-9 shrink-0" iconClassName="h-4 w-4" />
                <Button
                  size="sm"
                  className="h-9 flex-1 border-brand bg-brand text-brand-foreground hover:bg-brand-hover hover:text-brand-foreground"
                  asChild
                >
                  <Link href="/cadastro" onClick={close}>
                    Criar conta
                  </Link>
                </Button>
              </div>
            </div>
          )}
          {isLoggedIn && (
            <Button
              variant="ghost"
              className="mt-2 h-10 w-full justify-start px-2.5 text-sm hover:text-brand"
              onClick={() => {
                logout()
                close()
              }}
            >
              <LogOut className="mr-2 h-4 w-4 shrink-0" />
              Sair
            </Button>
          )}
        </nav>
      </SheetContent>
    </Sheet>
  )
}
