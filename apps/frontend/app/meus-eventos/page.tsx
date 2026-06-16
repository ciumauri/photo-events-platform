"use client"

import { useEffect } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Loader2 } from "lucide-react"
import { PageShell } from "@/components/page-shell"
import { eventHubHref, parseEventHubTab } from "@/lib/event-hub"

export default function MeusEventosRedirectPage() {
  const router = useRouter()
  const searchParams = useSearchParams()

  useEffect(() => {
    const tab = parseEventHubTab(searchParams.get("tab"))
    const target = tab === "inscritos" ? eventHubHref("inscritos") : eventHubHref("meus")
    router.replace(target)
  }, [router, searchParams])

  return (
    <PageShell>
      <div className="flex justify-center py-24">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    </PageShell>
  )
}
