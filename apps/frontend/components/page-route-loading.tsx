import { PageShell } from "@/components/page-shell"
import { Loader2 } from "lucide-react"
import { cn } from "@/lib/utils"
import { CARD_GRID_CLASS } from "@/lib/page-layout"

export function PageRouteLoading({ showHeader = true }: { showHeader?: boolean }) {
  return (
    <PageShell showHeader={showHeader}>
      <div className="flex flex-1 items-center justify-center py-24">
        <Loader2 className="h-8 w-8 animate-spin text-brand" aria-label="Carregando" />
      </div>
    </PageShell>
  )
}

export function CardGridSkeleton({ count = 8, className }: { count?: number; className?: string }) {
  return (
    <div className={cn(CARD_GRID_CLASS, className)}>
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="overflow-hidden rounded-lg border border-border bg-card animate-pulse"
        >
          <div className="aspect-square bg-muted" />
          <div className="space-y-2 p-4">
            <div className="h-4 w-3/4 rounded bg-muted" />
            <div className="h-3 w-1/2 rounded bg-muted" />
          </div>
        </div>
      ))}
    </div>
  )
}
