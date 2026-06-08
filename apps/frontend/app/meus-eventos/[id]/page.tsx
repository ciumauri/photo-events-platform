"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { useParams } from "next/navigation"
import { Calendar, FolderPlus, Loader2, Plus, UserCheck, Globe } from "lucide-react"
import { ProtectedRoute } from "@/components/protected-route"
import { PageHero } from "@/components/page-hero"
import { PageShell } from "@/components/page-shell"
import { PAGE_MAIN_CLASS } from "@/lib/page-layout"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import {
  fetchEvent,
  fetchEventAlbums,
  createEventAlbum,
  createAlbumFolder,
  updateEvent,
  eventStatusLabel,
  type Event,
} from "@/lib/api/events"
import { fetchPendingEventEnrollments } from "@/lib/api/event-enrollments"
import type { Album } from "@/lib/types"
import { toast } from "@/lib/utils/toast"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { EventEnrollmentsDialog } from "@/components/event-enrollments-dialog"

export default function MeuEventoDetailPage() {
  const params = useParams()
  const eventId = String(params.id)
  const [event, setEvent] = useState<Event | null>(null)
  const [albums, setAlbums] = useState<Album[]>([])
  const [pendingCount, setPendingCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [albumDialogOpen, setAlbumDialogOpen] = useState(false)
  const [enrollmentsOpen, setEnrollmentsOpen] = useState(false)
  const [folderDialog, setFolderDialog] = useState<{ albumId: string; albumName: string } | null>(null)
  const [albumName, setAlbumName] = useState("")
  const [albumDate, setAlbumDate] = useState("")
  const [folderName, setFolderName] = useState("")
  const [folderDate, setFolderDate] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [publishing, setPublishing] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [ev, alb, pending] = await Promise.all([
        fetchEvent(eventId),
        fetchEventAlbums(eventId, true),
        fetchPendingEventEnrollments(eventId).catch(() => []),
      ])
      setEvent(ev)
      setAlbums(alb)
      setPendingCount(pending.length)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao carregar evento")
    } finally {
      setLoading(false)
    }
  }, [eventId])

  useEffect(() => {
    load()
  }, [load])

  const handleCreateAlbum = async () => {
    if (!albumName.trim() || !albumDate) return
    setSubmitting(true)
    try {
      await createEventAlbum(eventId, {
        name: albumName.trim(),
        date: new Date(`${albumDate}T12:00:00`).toISOString(),
        allows_subalbums: true,
      })
      toast.success("Álbum criado")
      setAlbumDialogOpen(false)
      setAlbumName("")
      setAlbumDate("")
      await load()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao criar álbum")
    } finally {
      setSubmitting(false)
    }
  }

  const handleCreateFolder = async () => {
    if (!folderDialog || !folderName.trim() || !folderDate) return
    setSubmitting(true)
    try {
      await createAlbumFolder(folderDialog.albumId, {
        name: folderName.trim(),
        date: new Date(`${folderDate}T12:00:00`).toISOString(),
      })
      toast.success("Pasta criada")
      setFolderDialog(null)
      setFolderName("")
      setFolderDate("")
      await load()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao criar pasta")
    } finally {
      setSubmitting(false)
    }
  }

  const handlePublish = async () => {
    setPublishing(true)
    try {
      const updated = await updateEvent(eventId, { status: "PUBLISHED" })
      setEvent(updated)
      toast.success("Evento publicado", {
        description: event?.acceptsEnrollments
          ? "Fotógrafos já podem se inscrever em Eventos disponíveis."
          : undefined,
      })
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao publicar evento")
    } finally {
      setPublishing(false)
    }
  }

  const handleArchive = async () => {
    setPublishing(true)
    try {
      const updated = await updateEvent(eventId, { status: "ARCHIVED" })
      setEvent(updated)
      toast.success("Evento arquivado")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao arquivar evento")
    } finally {
      setPublishing(false)
    }
  }

  const handleToggleEnrollments = async (checked: boolean) => {
    try {
      const updated = await updateEvent(eventId, { accepts_enrollments: checked })
      setEvent(updated)
      toast.success(checked ? "Inscrições abertas" : "Inscrições fechadas")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao atualizar evento")
    }
  }

  const foldersByAlbum = albums.reduce<Record<string, Album[]>>((acc, a) => {
    if (a.parentAlbumId) {
      const pid = a.parentAlbumId
      if (!acc[pid]) acc[pid] = []
      acc[pid].push(a)
    }
    return acc
  }, {})

  const rootAlbums = albums.filter((a) => !a.parentAlbumId)

  return (
    <ProtectedRoute allowedRoles={["PHOTOGRAPHER", "ADMIN"]}>
      <PageShell>
        {loading || !event ? (
          <div className="flex justify-center py-24">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <>
            <PageHero
              title={event.name}
              description={`Evento → Álbum (cidade/equipe) → Pasta (dia). ${event.location || ""}`}
            />
            <main className={PAGE_MAIN_CLASS}>
              <Card className="mb-6">
                <CardContent className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={event.status === "PUBLISHED" ? "default" : "secondary"}>
                        {eventStatusLabel(event.status)}
                      </Badge>
                      {event.acceptsEnrollments && event.status === "PUBLISHED" ? (
                        <Badge variant="outline">Aceita inscrições</Badge>
                      ) : null}
                      {pendingCount > 0 ? (
                        <Badge variant="destructive">{pendingCount} inscrição(ões) pendente(s)</Badge>
                      ) : null}
                    </div>
                    <div className="flex items-center gap-3">
                      <Switch
                        id="accepts-enrollments"
                        checked={event.acceptsEnrollments}
                        onCheckedChange={handleToggleEnrollments}
                        disabled={event.status === "ARCHIVED"}
                      />
                      <Label htmlFor="accepts-enrollments" className="text-sm">
                        Permitir inscrição de fotógrafos
                      </Label>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {event.status === "DRAFT" ? (
                      <Button size="sm" onClick={handlePublish} disabled={publishing}>
                        {publishing ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <>
                            <Globe className="mr-2 h-4 w-4" />
                            Publicar evento
                          </>
                        )}
                      </Button>
                    ) : null}
                    {event.status === "PUBLISHED" ? (
                      <Button size="sm" variant="outline" onClick={handleArchive} disabled={publishing}>
                        Arquivar
                      </Button>
                    ) : null}
                    <Button size="sm" variant="outline" onClick={() => setEnrollmentsOpen(true)}>
                      <UserCheck className="mr-2 h-4 w-4" />
                      Inscrições
                      {pendingCount > 0 ? ` (${pendingCount})` : ""}
                    </Button>
                  </div>
                </CardContent>
              </Card>

              <div className="mb-6 flex flex-wrap gap-2">
                <Button variant="outline" size="sm" asChild>
                  <Link href="/meus-eventos">← Meus eventos</Link>
                </Button>
                <Button size="sm" onClick={() => setAlbumDialogOpen(true)}>
                  <Plus className="mr-2 h-4 w-4" />
                  Novo álbum
                </Button>
              </div>

              {rootAlbums.length === 0 ? (
                <Card>
                  <CardContent className="py-10 text-center text-muted-foreground">
                    <p>Nenhum álbum neste evento.</p>
                    <p className="mt-2 text-sm">
                      Adicione um álbum (ex.: São Gonçalo) e depois pastas (ex.: dia 1).
                    </p>
                  </CardContent>
                </Card>
              ) : (
                <div className="space-y-6">
                  {rootAlbums.map((album) => (
                    <Card key={album.id}>
                      <CardContent className="space-y-4 p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <h3 className="font-semibold">{album.name}</h3>
                            <p className="text-xs text-muted-foreground">
                              Álbum · {album.date.toLocaleDateString("pt-BR")}
                            </p>
                          </div>
                          <div className="flex gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() =>
                                setFolderDialog({ albumId: album.id, albumName: album.name })
                              }
                            >
                              <FolderPlus className="mr-2 h-4 w-4" />
                              Nova pasta
                            </Button>
                            <Button variant="secondary" size="sm" asChild>
                              <Link href={`/album/${album.id}`}>Abrir</Link>
                            </Button>
                          </div>
                        </div>
                        {(foldersByAlbum[album.id] ?? []).length > 0 ? (
                          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                            {(foldersByAlbum[album.id] ?? []).map((folder) => (
                              <li key={folder.id}>
                                <Link
                                  href={`/album/${folder.id}`}
                                  className="flex items-center gap-2 rounded-md border p-3 text-sm hover:bg-muted/50"
                                >
                                  <Calendar className="h-4 w-4 shrink-0 text-muted-foreground" />
                                  <span>
                                    {folder.name} · {folder.date.toLocaleDateString("pt-BR")}
                                  </span>
                                </Link>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="text-sm text-muted-foreground">
                            Nenhuma pasta. Crie &quot;dia 1&quot;, &quot;dia 2&quot;, etc.
                          </p>
                        )}
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </main>
          </>
        )}

        <EventEnrollmentsDialog
          eventId={eventId}
          eventName={event?.name ?? "Evento"}
          open={enrollmentsOpen}
          onOpenChange={setEnrollmentsOpen}
          onChanged={load}
        />

        <Dialog open={albumDialogOpen} onOpenChange={setAlbumDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Novo álbum no evento</DialogTitle>
            </DialogHeader>
            <div className="space-y-3">
              <div>
                <Label htmlFor="album-name">Nome (ex.: São Gonçalo)</Label>
                <Input
                  id="album-name"
                  value={albumName}
                  onChange={(e) => setAlbumName(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="album-date">Data</Label>
                <Input
                  id="album-date"
                  type="date"
                  value={albumDate}
                  onChange={(e) => setAlbumDate(e.target.value)}
                />
              </div>
            </div>
            <DialogFooter>
              <Button onClick={handleCreateAlbum} disabled={submitting}>
                Criar álbum
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={!!folderDialog} onOpenChange={(o) => !o && setFolderDialog(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Nova pasta em {folderDialog?.albumName}</DialogTitle>
            </DialogHeader>
            <div className="space-y-3">
              <div>
                <Label htmlFor="folder-name">Nome (ex.: dia 1)</Label>
                <Input
                  id="folder-name"
                  value={folderName}
                  onChange={(e) => setFolderName(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="folder-date">Data</Label>
                <Input
                  id="folder-date"
                  type="date"
                  value={folderDate}
                  onChange={(e) => setFolderDate(e.target.value)}
                />
              </div>
            </div>
            <DialogFooter>
              <Button onClick={handleCreateFolder} disabled={submitting}>
                Criar pasta
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </PageShell>
    </ProtectedRoute>
  )
}
