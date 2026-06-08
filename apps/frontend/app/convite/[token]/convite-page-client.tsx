"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { Loader2 } from "lucide-react"
import { PageShell } from "@/components/page-shell"
import { PAGE_MAIN_CLASS } from "@/lib/page-layout"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { useAuth } from "@/lib/contexts/auth-context"
import { acceptAlbumInvitation, fetchInvitationPreview } from "@/lib/api/album-members"
import { toast } from "@/lib/utils/toast"

export default function ConvitePageClient({ token }: { token: string }) {
  const router = useRouter()
  const { user, isLoading: authLoading } = useAuth()
  const [preview, setPreview] = useState<Awaited<ReturnType<typeof fetchInvitationPreview>> | null>(null)
  const [loading, setLoading] = useState(true)
  const [accepting, setAccepting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setLoading(true)
    fetchInvitationPreview(token)
      .then(setPreview)
      .catch((e) => setError(e instanceof Error ? e.message : "Convite inválido"))
      .finally(() => setLoading(false))
  }, [token])

  const handleAccept = async () => {
    setAccepting(true)
    try {
      const result = await acceptAlbumInvitation(token)
      toast.success("Convite aceito!", { description: result.message })
      router.push(`/album/${result.album_id}`)
    } catch (e) {
      toast.error("Não foi possível aceitar", {
        description: e instanceof Error ? e.message : "Tente novamente.",
      })
    } finally {
      setAccepting(false)
    }
  }

  return (
    <PageShell>
      <main className={PAGE_MAIN_CLASS}>
      <div className="mx-auto max-w-md py-16">
        {loading || authLoading ? (
          <div className="flex justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : error ? (
          <Card>
            <CardContent className="py-10 text-center">
              <p className="text-destructive">{error}</p>
              <Button asChild className="mt-4" variant="outline">
                <Link href="/">Ir para início</Link>
              </Button>
            </CardContent>
          </Card>
        ) : preview ? (
          <Card>
            <CardContent className="space-y-4 py-8 text-center">
              <h1 className="text-xl font-semibold">Convite para enviar fotos</h1>
              <p className="text-muted-foreground">
                Você foi convidado a colaborar no álbum{" "}
                <span className="font-medium text-foreground">{preview.album_name}</span>
                {preview.album_location ? ` (${preview.album_location})` : ""}.
              </p>
              <p className="text-sm text-muted-foreground">
                Data: {new Date(preview.album_date).toLocaleDateString("pt-BR")}
              </p>
              {preview.email_restricted && (
                <p className="text-sm text-amber-600 dark:text-amber-400">
                  Este convite está restrito a um e-mail específico.
                </p>
              )}

              {!user ? (
                <div className="space-y-2 pt-2">
                  <p className="text-sm">Faça login ou cadastre-se como fotógrafo para aceitar.</p>
                  <Button asChild className="w-full">
                    <Link href={`/login?redirect=/convite/${token}`}>Entrar</Link>
                  </Button>
                  <Button asChild variant="outline" className="w-full">
                    <Link href={`/cadastro?redirect=/convite/${token}`}>Criar conta de fotógrafo</Link>
                  </Button>
                </div>
              ) : user.role !== "PHOTOGRAPHER" && user.role !== "ADMIN" ? (
                <p className="text-sm text-destructive">
                  Apenas contas de fotógrafo podem aceitar este convite.
                </p>
              ) : (
                <Button className="w-full" onClick={handleAccept} disabled={accepting}>
                  {accepting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Aceitar e enviar fotos"}
                </Button>
              )}
            </CardContent>
          </Card>
        ) : null}
      </div>
      </main>
    </PageShell>
  )
}
