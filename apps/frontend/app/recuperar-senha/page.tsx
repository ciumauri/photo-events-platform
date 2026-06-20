"use client"

import { useState } from "react"
import Link from "next/link"
import { toast } from "@/lib/utils/toast"
import { PageHero } from "@/components/page-hero"
import { PageShell } from "@/components/page-shell"
import { PAGE_MAIN_FORM_CLASS } from "@/lib/page-layout"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { requestPasswordReset } from "@/lib/api/auth"
import { Loader2, AlertCircle, CheckCircle2, ArrowLeft } from "lucide-react"

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setSuccessMessage(null)
    setIsLoading(true)

    try {
      const result = await requestPasswordReset(email.trim())
      setSuccessMessage(result.message)
      toast.success("E-mail enviado", {
        description: "Verifique sua caixa de entrada e o spam.",
      })
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Erro ao solicitar redefinição de senha."
      setError(message)
      toast.error("Erro", { description: message })
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <PageShell>
      <PageHero
        size="compact"
        title="Recuperar senha"
        description="Enviaremos um link para redefinir sua senha."
      />
      <main className={PAGE_MAIN_FORM_CLASS}>
        <Card className="w-full max-w-md">
          <CardHeader className="space-y-1">
            <CardTitle className="text-2xl font-bold">Esqueceu a senha?</CardTitle>
            <CardDescription>
              Informe o e-mail da sua conta. Se existir cadastro, enviaremos instruções.
            </CardDescription>
          </CardHeader>
          <form onSubmit={handleSubmit}>
            <CardContent className="space-y-4">
              {successMessage && (
                <Alert>
                  <CheckCircle2 className="h-4 w-4" />
                  <AlertDescription>{successMessage}</AlertDescription>
                </Alert>
              )}
              {error && (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="seu@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  disabled={isLoading || !!successMessage}
                />
              </div>
            </CardContent>
            <CardFooter className="flex flex-col space-y-4">
              {!successMessage && (
                <Button type="submit" className="w-full" disabled={isLoading}>
                  {isLoading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Enviando...
                    </>
                  ) : (
                    "Enviar link de redefinição"
                  )}
                </Button>
              )}
              <Link
                href="/login"
                className="inline-flex items-center justify-center gap-2 text-sm text-muted-foreground hover:text-foreground"
              >
                <ArrowLeft className="h-4 w-4" />
                Voltar ao login
              </Link>
            </CardFooter>
          </form>
        </Card>
      </main>
    </PageShell>
  )
}
