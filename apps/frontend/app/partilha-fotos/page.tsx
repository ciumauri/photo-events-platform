"use client"

import { Suspense, useEffect, useState } from "react"
import { useSearchParams } from "next/navigation"
import Link from "next/link"
import { Loader2, CheckCircle2, AlertCircle } from "lucide-react"
import { downloadSharedPhotosFromShareToken } from "@/lib/api/photos"
import { PageShell } from "@/components/page-shell"
import { PAGE_HEADER_OFFSET_CLASS } from "@/lib/page-layout"
import { cn } from "@/lib/utils"

function PartilhaFotosContent() {
  const searchParams = useSearchParams()
  const t = searchParams.get("t")
  const [phase, setPhase] = useState<"loading" | "ok" | "err">("loading")
  const [message, setMessage] = useState("")

  useEffect(() => {
    if (!t?.trim()) {
      setPhase("err")
      setMessage("Este link está incompleto ou foi copiado mal.")
      return
    }
    let cancelled = false
    setPhase("loading")
    setMessage("")
    downloadSharedPhotosFromShareToken(t.trim())
      .then(() => {
        if (!cancelled) {
          setPhase("ok")
          setMessage(
            "No telemóvel pode abrir-se a partilha para guardar nas Fotos ou nos Ficheiros. No computador, cada imagem descarrega em seguida. Se não vir nada, verifique o bloqueador de pop-ups.",
          )
        }
      })
      .catch((e) => {
        if (!cancelled) {
          setPhase("err")
          setMessage(e instanceof Error ? e.message : "Link inválido ou expirado.")
        }
      })
    return () => {
      cancelled = true
    }
  }, [t])

  return (
    <PageShell>
      <main
        className={cn(
          'mx-auto flex max-w-lg flex-1 flex-col justify-center px-4 py-12 text-center sm:px-6 lg:px-8',
          PAGE_HEADER_OFFSET_CLASS
        )}
      >
        {phase === "loading" ? (
          <>
            <Loader2 className="mx-auto h-12 w-12 animate-spin text-brand" aria-hidden />
            <h1 className="mt-6 text-xl font-semibold sm:text-2xl">A preparar as suas fotos…</h1>
            <p className="mt-2 text-sm text-muted-foreground">Aguarde um momento.</p>
          </>
        ) : null}
        {phase === "ok" ? (
          <>
            <CheckCircle2 className="mx-auto h-12 w-12 text-success" aria-hidden />
            <h1 className="mt-6 text-xl font-semibold sm:text-2xl">Download iniciado</h1>
            <p className="mt-2 text-sm text-muted-foreground">{message}</p>
            <p className="mt-4 text-xs text-muted-foreground">
              Estes links de partilha expiram ao fim de algumas horas por segurança.
            </p>
          </>
        ) : null}
        {phase === "err" ? (
          <>
            <AlertCircle className="mx-auto h-12 w-12 text-destructive" aria-hidden />
            <h1 className="mt-6 text-xl font-semibold sm:text-2xl">Não foi possível descarregar</h1>
            <p className="mt-2 text-sm text-muted-foreground">{message}</p>
          </>
        ) : null}
        <Link
          href="/albuns"
          className="mt-10 text-sm font-medium text-brand hover:underline"
        >
          Ver álbuns
        </Link>
      </main>
    </PageShell>
  )
}

export default function PartilhaFotosPage() {
  return (
    <Suspense
      fallback={
        <PageShell>
          <div className="flex flex-1 items-center justify-center py-24">
            <Loader2 className="h-10 w-10 animate-spin text-brand" aria-hidden />
          </div>
        </PageShell>
      }
    >
      <PartilhaFotosContent />
    </Suspense>
  )
}
