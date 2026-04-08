"use client"

import { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "@/lib/utils/toast"
import { Loader2 } from "lucide-react"
import { getApiBaseUrl } from "@/lib/api/config"

export default function GoogleCallbackPage() {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const processedRef = useRef(false)

  useEffect(() => {
    const handleCallback = async () => {
      // Ler da URL diretamente: useSearchParams() no Next pode não estar pronto no primeiro render
      const params = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null
      const code = params?.get("code") ?? null
      const state = params?.get("state") ?? ""

      if (!code) {
        const msg = "Nenhum código de autorização recebido do Google"
        setError(msg)
        toast.error("Erro ao fazer login com Google", { description: msg })
        setTimeout(() => router.push("/login"), 3000)
        return
      }

      // O código do Google é de uso único. Evitar processar duas vezes (ex.: React Strict Mode).
      if (processedRef.current) return
      processedRef.current = true

      try {
        // Trocar código por JWT no backend
        const apiUrl = getApiBaseUrl()
        const response = await fetch(
          `${apiUrl}/api/auth/google/callback?code=${encodeURIComponent(code)}&state=${encodeURIComponent(state)}`,
          {
            method: "POST",
          }
        )

        if (!response.ok) {
          const errorData = await response.json()
          throw new Error(errorData.detail || "Erro ao fazer login com Google")
        }

        const data = await response.json()

        if (!data.success || !data.access_token) {
          throw new Error("Nenhum token recebido do servidor")
        }

        // Salvar token no localStorage
        localStorage.setItem("access_token", data.access_token)
        localStorage.setItem("user", JSON.stringify(data.user))

        toast.success("Login com Google realizado com sucesso!", {
          description: `Bem-vindo, ${data.user.email}!`,
        })

        // Redirecionar com reload para o AuthProvider ler o token (já está montado e não reexecuta useEffect)
        window.location.href = "/"
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : "Erro desconhecido ao fazer login com Google"
        setError(errorMessage)
        toast.error("Erro ao fazer login com Google", {
          description: errorMessage,
        })

        // Redirecionar para login após 3 segundos
        setTimeout(() => {
          router.push("/login")
        }, 3000)
      }
    }

    handleCallback()
  }, [router])

  return (
    <div className="flex flex-col items-center justify-center min-h-screen gap-4">
      {error ? (
        <div className="text-center">
          <h1 className="text-2xl font-bold text-red-600">Erro ao fazer login</h1>
          <p className="text-muted-foreground mt-2">{error}</p>
          <p className="text-sm text-muted-foreground mt-4">Redirecionando para login...</p>
        </div>
      ) : (
        <>
          <Loader2 className="h-8 w-8 animate-spin" />
          <p className="text-lg text-muted-foreground">Fazendo login com Google...</p>
        </>
      )}
    </div>
  )
}
