"use client"

import { useEffect, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { toast } from "@/lib/utils/toast"
import { Loader2 } from "lucide-react"
import { getApiBaseUrl } from "@/lib/api/config"

export default function GoogleCallbackPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const handleCallback = async () => {
      try {
        // Pegar código de autorização da URL
        const code = searchParams.get("code")
        const state = searchParams.get("state")

        if (!code) {
          throw new Error("Nenhum código de autorização recebido do Google")
        }

        // Trocar código por JWT no backend
        const apiUrl = getApiBaseUrl()
        const response = await fetch(
          `${apiUrl}/api/auth/google/callback?code=${code}&state=${state || ""}`,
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

        // Redirecionar para dashboard
        router.push("/")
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
  }, [searchParams, router, setAuthData])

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
