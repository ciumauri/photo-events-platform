import type { ReactNode } from "react"
import { Header } from "@/components/header"
import { cn } from "@/lib/utils"
import { PAGE_SHELL_CLASS } from "@/lib/page-layout"

type PageShellProps = {
  children: ReactNode
  className?: string
  showHeader?: boolean
  /** Header fixo e transparente sobre o hero; ganha fundo ao rolar. */
  headerOverlay?: boolean
}

export function PageShell({
  children,
  className,
  showHeader = true,
  headerOverlay = false,
}: PageShellProps) {
  return (
    <div className={cn(PAGE_SHELL_CLASS, className)}>
      {showHeader && <Header variant={headerOverlay ? "overlay" : "default"} />}
      {children}
    </div>
  )
}
