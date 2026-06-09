"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { Loader2 } from "lucide-react"
import { PageShell } from "@/components/page-shell"

/** Inscrições passaram para a aba &quot;Inscritos&quot; em Meus eventos. */
export default function MinhasInscricoesRedirectPage() {
  const router = useRouter()

  useEffect(() => {
    router.replace("/meus-eventos?tab=inscritos")
  }, [router])

  return (
    <PageShell>
      <div className="flex justify-center py-24">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    </PageShell>
  )
}
