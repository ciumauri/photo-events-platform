"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { Loader2 } from "lucide-react"
import { PageShell } from "@/components/page-shell"
import { EVENT_HUB_BASE } from "@/lib/event-hub"

export default function EventosDisponiveisRedirectPage() {
  const router = useRouter()

  useEffect(() => {
    router.replace(EVENT_HUB_BASE)
  }, [router])

  return (
    <PageShell>
      <div className="flex justify-center py-24">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    </PageShell>
  )
}
