import type { ReactNode } from "react"
import { Header } from "@/components/header"
import { cn } from "@/lib/utils"
import { PAGE_SHELL_CLASS } from "@/lib/page-layout"

type PageShellProps = {
  children: ReactNode
  className?: string
  showHeader?: boolean
}

export function PageShell({ children, className, showHeader = true }: PageShellProps) {
  return (
    <div className={cn(PAGE_SHELL_CLASS, className)}>
      {showHeader && <Header />}
      {children}
    </div>
  )
}
