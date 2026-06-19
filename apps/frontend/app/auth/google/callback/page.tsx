"use client"

import { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "@/lib/utils/toast"
import { Loader2 } from "lucide-react"
import { getApiBaseUrl } from "@/lib/api/config"
import {
  clearGoogleOAuthContext,
  peekGoogleOAuthContext,
} from "@/lib/google-oauth"

export default function GoogleCallbackPage() {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const [statusMessage, setStatusMessage] = useState("Conectando com Google...")
  const processedRef = useRef(false)

  useEffect(() => {
    const handleCallback = async () => {
      const params = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null
      const code = params?.get("code") ?? null
      const state = params?.get("state") ?? ""
      const { role, intent } = peekGoogleOAuthContext()
      const isRegister = intent === "register"
      const fallbackPath = isRegister ? "/cadastro" : "/login"

      if (!code) {
        const msg = "Nenhum código de autorização recebido do Google"
        setError(msg)
        toast.error(isRegister ? "Erro ao cadastrar com Google" : "Erro ao fazer login com Google", {
          description: msg,
        })
        clearGoogleOAuthContext()
        setTimeout(() => router.push(fallbackPath), 3000)
        return
      }

      if (processedRef.current) return
      processedRef.current = true

      setStatusMessage(isRegister ? "Criando sua conta com Google..." : "Fazendo login com Google...")

      try {
        const apiUrl = getApiBaseUrl()
        const callbackParams = new URLSearchParams({
          code,
          state,
        })
        if (role) {
          callbackParams.set("role", role)
        }

        const response = await fetch(
          `${apiUrl}/api/auth/google/callback?${callbackParams.toString()}`,
          { method: "POST" },
        )

        if (!response.ok) {
          const errorData = await response.json()
          throw new Error(errorData.detail || "Erro ao autenticar com Google")
        }

        const data = await response.json()

        if (!data.success || !data.access_token) {
          throw new Error("Nenhum token recebido do servidor")
        }

        localStorage.setItem("access_token", data.access_token)
        localStorage.setItem("user", JSON.stringify(data.user))
        clearGoogleOAuthContext()

        toast.success(
          isRegister ? "Cadastro com Google realizado com sucesso!" : "Login com Google realizado com sucesso!",
          { description: `Bem-vindo, ${data.user.email}!` },
        )

        window.location.href = "/"
      } catch (err) {
        const errorMessage =
          err instanceof Error ? err.message : "Erro desconhecido ao autenticar com Google"
        setError(errorMessage)
        clearGoogleOAuthContext()
        toast.error(isRegister ? "Erro ao cadastrar com Google" : "Erro ao fazer login com Google", {
          description: errorMessage,
        })

        setTimeout(() => {
          router.push(fallbackPath)
        }, 3000)
      }
    }

    void handleCallback()
  }, [router])

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4">
      {error ? (
        <div className="text-center">
          <h1 className="text-2xl font-bold text-red-600">Erro na autenticação</h1>
          <p className="mt-2 text-muted-foreground">{error}</p>
          <p className="mt-4 text-sm text-muted-foreground">Redirecionando...</p>
        </div>
      ) : (
        <>
          <Loader2 className="h-8 w-8 animate-spin" />
          <p className="text-lg text-muted-foreground">{statusMessage}</p>
        </>
      )}
    </div>
  )
}
