import { PageShell } from "@/components/page-shell"
import { PAGE_HEADER_OFFSET_CLASS } from "@/lib/page-layout"
import { cn } from "@/lib/utils"
import { Loader2 } from "lucide-react"

export default function FotografoLoading() {
  return (
    <PageShell>
      <div
        className={cn(
          "flex flex-1 items-center justify-center px-4 py-24",
          PAGE_HEADER_OFFSET_CLASS
        )}
      >
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    </PageShell>
  )
}
