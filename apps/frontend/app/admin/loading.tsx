import { PageShell } from "@/components/page-shell"
import { Loader2 } from "lucide-react"

export default function AdminLoading() {
  return (
    <PageShell showHeader={false}>
      <div className="flex flex-1 items-center justify-center py-24">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    </PageShell>
  )
}
