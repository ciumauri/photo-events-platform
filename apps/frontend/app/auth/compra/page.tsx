"use client"

import { useEffect, useRef, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Loader2 } from "lucide-react"
import { toast } from "@/lib/utils/toast"
import {
  exchangePostPurchaseToken,
  persistAuthSessionFromGuestCheckout,
} from "@/lib/api/auth"

export default function PostPurchaseAuthPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [error, setError] = useState<string | null>(null)
  const processedRef = useRef(false)

  useEffect(() => {
    const token = searchParams.get("token")
    if (!token) {
      setError("Link inválido. Verifique o e-mail de confirmação da compra.")
      return
    }

    if (processedRef.current) return
    processedRef.current = true

    const run = async () => {
      try {
        const session = await exchangePostPurchaseToken(token)
        persistAuthSessionFromGuestCheckout(session)
        toast.success("Acesso liberado!", {
          description: "Suas fotos compradas estão prontas para download.",
        })
        router.replace("/minhas-fotos")
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : "Não foi possível validar o link. Tente fazer login com seu email."
        setError(message)
        toast.error("Link expirado ou inválido", { description: message })
      }
    }

    void run()
  }, [router, searchParams])

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-4">
      {error ? (
        <div className="max-w-md text-center">
          <h1 className="text-2xl font-bold text-red-600">Não foi possível entrar</h1>
          <p className="mt-2 text-muted-foreground">{error}</p>
          <button
            type="button"
            className="mt-6 text-sm text-primary underline"
            onClick={() => router.push("/login")}
          >
            Ir para login
          </button>
        </div>
      ) : (
        <>
          <Loader2 className="h-8 w-8 animate-spin" />
          <p className="text-lg text-muted-foreground">Abrindo suas fotos...</p>
        </>
      )}
    </div>
  )
}
