"use client"

import { useCallback, useEffect, useState } from "react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Loader2, Copy, Link2, Trash2, UserPlus } from "lucide-react"
import { toast } from "@/lib/utils/toast"
import {
  addAlbumMemberByEmail,
  createAlbumInvitation,
  fetchAlbumInvitations,
  fetchAlbumMembers,
  removeAlbumMember,
  type AlbumInvitation,
  type AlbumMember,
} from "@/lib/api/album-members"
import {
  approveEnrollment,
  fetchPendingEnrollments,
  rejectEnrollment,
  type AlbumEnrollment,
} from "@/lib/api/album-enrollments"

interface AlbumMembersDialogProps {
  albumId: string
  albumName: string
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function AlbumMembersDialog({
  albumId,
  albumName,
  open,
  onOpenChange,
}: AlbumMembersDialogProps) {
  const [members, setMembers] = useState<AlbumMember[]>([])
  const [invitations, setInvitations] = useState<AlbumInvitation[]>([])
  const [pendingEnrollments, setPendingEnrollments] = useState<AlbumEnrollment[]>([])
  const [email, setEmail] = useState("")
  const [inviteEmail, setInviteEmail] = useState("")
  const [loading, setLoading] = useState(false)
  const [adding, setAdding] = useState(false)
  const [creatingLink, setCreatingLink] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [m, i, p] = await Promise.all([
        fetchAlbumMembers(albumId),
        fetchAlbumInvitations(albumId),
        fetchPendingEnrollments(albumId).catch(() => []),
      ])
      setMembers(m)
      setInvitations(i)
      setPendingEnrollments(p)
    } catch (e) {
      toast.error("Erro ao carregar", {
        description: e instanceof Error ? e.message : "Tente novamente.",
      })
    } finally {
      setLoading(false)
    }
  }, [albumId])

  useEffect(() => {
    if (open) load()
  }, [open, load])

  const handleAddByEmail = async () => {
    if (!email.trim()) return
    setAdding(true)
    try {
      await addAlbumMemberByEmail(albumId, email.trim())
      setEmail("")
      toast.success("Fotógrafo associado")
      await load()
    } catch (e) {
      toast.error("Não foi possível associar", {
        description: e instanceof Error ? e.message : "Verifique o e-mail.",
      })
    } finally {
      setAdding(false)
    }
  }

  const handleRemove = async (userId: string) => {
    try {
      await removeAlbumMember(albumId, userId)
      toast.success("Fotógrafo removido")
      await load()
    } catch (e) {
      toast.error("Erro ao remover", {
        description: e instanceof Error ? e.message : "Tente novamente.",
      })
    }
  }

  const copyInviteLink = (path: string) => {
    const url = `${window.location.origin}${path}`
    void navigator.clipboard.writeText(url)
    toast.success("Link copiado")
  }

  const handleApprove = async (enrollmentId: string) => {
    try {
      await approveEnrollment(albumId, enrollmentId)
      toast.success("Inscrição aprovada")
      await load()
    } catch (e) {
      toast.error("Erro ao aprovar", {
        description: e instanceof Error ? e.message : "Tente novamente.",
      })
    }
  }

  const handleReject = async (enrollmentId: string) => {
    try {
      await rejectEnrollment(albumId, enrollmentId)
      toast.success("Inscrição recusada")
      await load()
    } catch (e) {
      toast.error("Erro ao recusar", {
        description: e instanceof Error ? e.message : "Tente novamente.",
      })
    }
  }

  const handleCreateLink = async () => {
    setCreatingLink(true)
    try {
      const inv = await createAlbumInvitation(albumId, {
        email: inviteEmail.trim() || undefined,
      })
      setInviteEmail("")
      await load()
      copyInviteLink(inv.invite_path)
    } catch (e) {
      toast.error("Erro ao criar convite", {
        description: e instanceof Error ? e.message : "Tente novamente.",
      })
    } finally {
      setCreatingLink(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Fotógrafos do álbum</DialogTitle>
          <DialogDescription>
            Associe fotógrafos cadastrados ou gere um link de convite para{" "}
            <span className="font-medium text-foreground">{albumName}</span>.
            Eles só poderão enviar fotos — sem acesso a preços ou financeiro.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          <div className="space-y-2">
            <Label htmlFor="member-email">Associar por e-mail</Label>
            <div className="flex gap-2">
              <Input
                id="member-email"
                type="email"
                placeholder="fotografo@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleAddByEmail()}
              />
              <Button type="button" onClick={handleAddByEmail} disabled={adding || !email.trim()}>
                {adding ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              O fotógrafo precisa ter cadastro na plataforma com perfil de fotógrafo.
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="invite-email">Convite por link (e-mail opcional)</Label>
            <div className="flex gap-2">
              <Input
                id="invite-email"
                type="email"
                placeholder="Restringir a um e-mail (opcional)"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
              />
              <Button type="button" variant="secondary" onClick={handleCreateLink} disabled={creatingLink}>
                {creatingLink ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <>
                    <Link2 className="mr-1 h-4 w-4" />
                    Link
                  </>
                )}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Sem e-mail, o mesmo link pode ser usado por vários fotógrafos até a data de expiração.
              Com e-mail, o link vale só para essa conta.
            </p>
          </div>

          {loading ? (
            <div className="flex justify-center py-4">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <>
              {pendingEnrollments.length > 0 && (
                <div className="space-y-2">
                  <p className="text-sm font-medium">Inscrições pendentes</p>
                  <ul className="divide-y rounded-md border">
                    {pendingEnrollments.map((p) => (
                      <li key={p.id} className="flex flex-col gap-2 px-3 py-2 text-sm sm:flex-row sm:items-center sm:justify-between">
                        <span>{p.user_email}</span>
                        <div className="flex gap-2">
                          <Button type="button" size="sm" onClick={() => handleApprove(p.id)}>
                            Aprovar
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => handleReject(p.id)}
                          >
                            Recusar
                          </Button>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {members.length > 0 && (
                <div className="space-y-2">
                  <p className="text-sm font-medium">Associados</p>
                  <ul className="divide-y rounded-md border">
                    {members.map((m) => (
                      <li key={m.id} className="flex items-center justify-between px-3 py-2 text-sm">
                        <span>{m.email}</span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-destructive"
                          onClick={() => handleRemove(m.user_id)}
                          aria-label={`Remover ${m.email}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {invitations.length > 0 && (
                <div className="space-y-2">
                  <p className="text-sm font-medium">Links pendentes</p>
                  <ul className="divide-y rounded-md border">
                    {invitations.map((inv) => (
                      <li key={inv.id} className="flex items-center justify-between gap-2 px-3 py-2 text-sm">
                        <div className="min-w-0">
                          <p className="truncate">
                            {inv.email ? `Para: ${inv.email}` : "Link aberto"}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            Expira em {new Date(inv.expires_at).toLocaleDateString("pt-BR")}
                          </p>
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => copyInviteLink(inv.invite_path)}
                        >
                          <Copy className="mr-1 h-3 w-3" />
                          Copiar
                        </Button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
