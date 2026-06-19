"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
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
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { register } from "@/lib/api/auth"
import { startGoogleOAuth } from "@/lib/google-oauth"
import { Loader2, AlertCircle, Eye, EyeOff, Mail } from "lucide-react"

export default function RegisterPage() {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [role, setRole] = useState<"CLIENT" | "PHOTOGRAPHER">("CLIENT")
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const router = useRouter()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (password.length < 6) {
      const errorMsg = "A senha deve ter pelo menos 6 caracteres"
      setError(errorMsg)
      toast.error("Erro de validação", {
        description: errorMsg,
      })
      return
    }

    setIsLoading(true)

    try {
      await register({ email, password, role })
      toast.success("Cadastro realizado com sucesso!", {
        description: `Conta ${role === "PHOTOGRAPHER" ? "de fotógrafo" : "de cliente"} criada. Faça login para continuar.`,
      })
      router.push("/login?registered=true")
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Erro ao cadastrar. Tente novamente."
      setError(errorMessage)
      toast.error("Erro ao cadastrar", {
        description: errorMessage,
      })
    } finally {
      setIsLoading(false)
    }
  }

  const handleGoogleRegister = async () => {
    try {
      setIsLoading(true)
      await startGoogleOAuth({ intent: "register", role })
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Erro ao iniciar cadastro com Google"
      setError(errorMessage)
      toast.error("Erro ao cadastrar com Google", {
        description: errorMessage,
      })
      setIsLoading(false)
    }
  }

  return (
    <PageShell>
      <PageHero size="compact" title="Cadastrar" description="Crie a sua conta para começar." />
      <main className={PAGE_MAIN_FORM_CLASS}>
        <Card className="w-full max-w-md">
          <CardHeader className="space-y-1">
            <CardTitle className="text-2xl font-bold">Cadastrar</CardTitle>
            <CardDescription>Crie sua conta para começar</CardDescription>
          </CardHeader>
          <div className="space-y-4">
            <CardContent className="space-y-4 pt-6">
              {error && (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              <div className="space-y-2">
                <Label>Tipo de conta</Label>
                <RadioGroup
                  value={role}
                  onValueChange={(value) => setRole(value as "CLIENT" | "PHOTOGRAPHER")}
                  className="flex flex-col gap-2"
                  disabled={isLoading}
                >
                  <label className="flex cursor-pointer items-center gap-2">
                    <RadioGroupItem value="CLIENT" id="client" />
                    Cliente
                  </label>
                  <label className="flex cursor-pointer items-center gap-2">
                    <RadioGroupItem value="PHOTOGRAPHER" id="photographer" />
                    Fotógrafo
                  </label>
                </RadioGroup>
              </div>

              <Button
                type="button"
                variant="outline"
                className="w-full"
                onClick={() => void handleGoogleRegister()}
                disabled={isLoading}
              >
                <Mail className="mr-2 h-4 w-4" />
                Cadastrar com Google
              </Button>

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
                  <div className="relative">
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      disabled={isLoading}
                      minLength={6}
                      className="pr-10"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="absolute right-0 top-0 h-full px-3"
                      onClick={() => setShowPassword((prev) => !prev)}
                      disabled={isLoading}
                      aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </Button>
                  </div>
                </div>
              </CardContent>
              <CardFooter className="flex flex-col space-y-4">
                <Button type="submit" className="w-full" disabled={isLoading}>
                  {isLoading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Cadastrando...
                    </>
                  ) : (
                    "Cadastrar"
                  )}
                </Button>
                <div className="text-center text-sm text-muted-foreground">
                  Já tem uma conta?{" "}
                  <Link href="/login" className="text-brand hover:underline">
                    Entrar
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
