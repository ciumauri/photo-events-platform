"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { Loader2 } from "lucide-react"
import { PageShell } from "@/components/page-shell"
import { eventHubHref } from "@/lib/event-hub"

export default function AlbunsParaEnviarRedirectPage() {
  const router = useRouter()

  useEffect(() => {
    router.replace(eventHubHref("enviar"))
  }, [router])

  return (
    <PageShell>
      <div className="flex justify-center py-24">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    </PageShell>
  )
}
