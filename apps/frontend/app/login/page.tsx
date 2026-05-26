"use client"

import { useState, useEffect } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { toast } from "@/lib/utils/toast"
import Link from "next/link"
import { PageHero } from "@/components/page-hero"
import { PageShell } from "@/components/page-shell"
import { PAGE_MAIN_FORM_CLASS } from "@/lib/page-layout"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { useAuth } from "@/lib/contexts/auth-context"
import { Loader2, AlertCircle, CheckCircle2 } from "lucide-react"
import { Mail } from "lucide-react"
import { getApiBaseUrl } from "@/lib/api/config"
import { getSafeRedirectPath } from "@/lib/utils"

export default function LoginPage() {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const { login, isAuthenticated, isLoading: authLoading } = useAuth()
  const router = useRouter()
  const searchParams = useSearchParams()
  const redirectPath = getSafeRedirectPath(searchParams.get("redirect"))

  useEffect(() => {
    if (!authLoading && isAuthenticated) {
      router.push(redirectPath)
    }

    if (searchParams.get("registered") === "true") {
      setSuccess(true)
    }
  }, [isAuthenticated, authLoading, router, searchParams, redirectPath])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setIsLoading(true)

    try {
      await login({ email, password })
      router.push(redirectPath)
    } catch (err) {
      // Tratar erro silenciosamente - não propagar para evitar overlay do Next.js
      const errorMessage = err instanceof Error ? err.message : "Erro ao fazer login. Tente novamente."
      setError(errorMessage)
      toast.error("Erro ao fazer login", {
        description: errorMessage,
      })
      // Prevenir que o erro seja propagado - retornar false para parar a propagação
      return false
    } finally {
      setIsLoading(false)
    }
  }

  const handleGoogleLogin = async () => {
    try {
      setIsLoading(true)
      // Redirecionar para o endpoint de autorização do Google
      const apiUrl = getApiBaseUrl()
      const response = await fetch(`${apiUrl}/api/auth/google/authorization-url`)
      const data = await response.json()
      
      if (data.authorization_url) {
        // Redirecionar para Google OAuth
        window.location.href = data.authorization_url
      } else {
        throw new Error("Não foi possível obter a URL de autorização do Google")
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Erro ao iniciar login com Google"
      setError(errorMessage)
      toast.error("Erro ao fazer login com Google", {
        description: errorMessage,
      })
      setIsLoading(false)
    }
  }

  return (
    <PageShell>
      <PageHero size="compact" title="Entrar" description="Aceda à sua conta para continuar." />
      <main className={PAGE_MAIN_FORM_CLASS}>
        <Card className="w-full max-w-md">
          <CardHeader className="space-y-1">
            <CardTitle className="text-2xl font-bold">Entrar</CardTitle>
            <CardDescription>Entre com sua conta para continuar</CardDescription>
          </CardHeader>
          <div className="space-y-4">
            <CardContent className="space-y-4 pt-6">
              {success && (
                <Alert>
                  <CheckCircle2 className="h-4 w-4" />
                  <AlertDescription>Cadastro realizado com sucesso! Faça login para continuar.</AlertDescription>
                </Alert>
              )}
              {error && (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}
              
              {/* Botão Google OAuth */}
              <Button
                type="button"
                variant="outline"
                className="w-full"
                onClick={handleGoogleLogin}
                disabled={isLoading}
              >
                <Mail className="mr-2 h-4 w-4" />
                Entrar com Google
              </Button>
              
              {/* Divisor */}
              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <span className="w-full border-t" />
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                  <span className="bg-card px-2 text-muted-foreground">ou</span>
                </div>
              </div>
            </CardContent>

            <form onSubmit={handleSubmit}>
              <CardContent className="space-y-4 pt-0">
                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="seu@email.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    disabled={isLoading}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="password">Senha</Label>
                  <Input
                    id="password"
                    type="password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    disabled={isLoading}
                  />
                </div>
              </CardContent>
              <CardFooter className="flex flex-col space-y-4">
                <Button type="submit" className="w-full" disabled={isLoading}>
                  {isLoading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Entrando...
                    </>
                  ) : (
                    "Entrar"
                  )}
                </Button>
                <div className="text-center text-sm text-muted-foreground">
                  Não tem uma conta?{" "}
                  <Link href="/cadastro" className="text-brand hover:underline">
                    Cadastre-se
                  </Link>
                </div>
              </CardFooter>
            </form>
          </div>
        </Card>
      </main>
    </PageShell>
  )
}
