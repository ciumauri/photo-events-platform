"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useParams, useRouter } from "next/navigation"
import { Calendar, Camera, CheckCircle2, Clock, Copy, FolderPlus, Globe, Loader2, Pencil, Plus, Share2, Trash2, User, UserCheck, Users } from "lucide-react"
import { ProtectedRoute } from "@/components/protected-route"
import { PageShell } from "@/components/page-shell"
import { PAGE_MAIN_CLASS } from "@/lib/page-layout"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ConfirmDialog } from "@/components/confirm-dialog"
import {
  fetchEvent,
  fetchEventAlbums,
  updateEvent,
  deleteEvent,
  eventStatusLabel,
  type Event,
} from "@/lib/api/events"
import {
  fetchEventEnrollments,
  fetchPendingEventEnrollments,
  enrollmentStatusBadgeClass,
  enrollmentStatusLabel,
  type EventEnrollment,
} from "@/lib/api/event-enrollments"
import type { Album } from "@/lib/types"
import { toast } from "@/lib/utils/toast"
import { EventEnrollmentsDialog } from "@/components/event-enrollments-dialog"
import { AlbumFormDialog } from "@/components/album-form-dialog"
import { EventFormDialog } from "@/components/event-form-dialog"
import { EventCoverSettings } from "@/components/event-cover-settings"
import { getEventShareUrl, shareEventLink } from "@/lib/event-share"
import { compareByNameAsc } from "@/lib/utils"
import { useAuth } from "@/lib/contexts/auth-context"
import { deleteAlbum } from "@/lib/api/albums"

function albumDeleteDescription(album: Album, folderCount = 0): string {
  const subCount = album.subalbumCount ?? folderCount
  const foldersNote =
    subCount > 0
      ? subCount === 1
        ? " A pasta interna também será excluída."
        : ` As ${subCount} pastas também serão excluídas.`
      : ""
  return `Tem certeza que deseja excluir "${album.name}"?${foldersNote} As fotos deixarão de aparecer no evento. Esta ação não pode ser desfeita.`
}

function formatEventDate(date: Date): string {
  return date.toLocaleDateString("pt-BR", { day: "numeric", month: "short", year: "numeric" })
}

export default function MeuEventoDetailPage() {
  const params = useParams()
  const router = useRouter()
  const { user } = useAuth()
  const eventId = String(params.id)
  const [event, setEvent] = useState<Event | null>(null)
  const [albums, setAlbums] = useState<Album[]>([])
  const [pendingCount, setPendingCount] = useState(0)
  const [enrollments, setEnrollments] = useState<EventEnrollment[]>([])
  const [loading, setLoading] = useState(true)
  const [albumDialogOpen, setAlbumDialogOpen] = useState(false)
  const [eventEditOpen, setEventEditOpen] = useState(false)
  const [editingAlbum, setEditingAlbum] = useState<Album | null>(null)
  const [folderParent, setFolderParent] = useState<{ id: string; name: string } | null>(null)
  const [enrollmentsOpen, setEnrollmentsOpen] = useState(false)
  const [enrollmentsTab, setEnrollmentsTab] = useState<"PENDING" | "APPROVED" | "REJECTED">("PENDING")
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [albumToDelete, setAlbumToDelete] = useState<Album | null>(null)
  const [deletingAlbum, setDeletingAlbum] = useState(false)
  const [publishing, setPublishing] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [linkCopied, setLinkCopied] = useState(false)
  const [pageTab, setPageTab] = useState<"overview" | "photographers">("overview")

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [ev, alb, pending, allEnrollments] = await Promise.all([
        fetchEvent(eventId),
        fetchEventAlbums(eventId, true),
        fetchPendingEventEnrollments(eventId).catch(() => []),
        fetchEventEnrollments(eventId, "ALL").catch(() => []),
      ])
      setEvent(ev)
      setAlbums(alb)
      setPendingCount(pending.length)
      setEnrollments(allEnrollments)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao carregar evento")
    } finally {
      setLoading(false)
    }
  }, [eventId])

  useEffect(() => {
    load()
  }, [load])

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

  const handleConfirmDeleteAlbum = async () => {
    if (!albumToDelete) return
    setDeletingAlbum(true)
    try {
      await deleteAlbum(albumToDelete.id)
      toast.success(
        albumToDelete.parentAlbumId ? "Pasta excluída" : "Álbum excluído",
        {
          description: "Pode criar um novo álbum ou pasta com o mesmo nome se quiser.",
        },
      )
      setAlbumToDelete(null)
      await load()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao excluir")
    } finally {
      setDeletingAlbum(false)
    }
  }

  const handleDeleteEvent = async () => {
    setDeleting(true)
    try {
      await deleteEvent(eventId)
      toast.success("Evento excluído", {
        description: "O evento e os álbuns/pastas vinculados foram removidos.",
      })
      router.push("/eventos")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao excluir evento")
    } finally {
      setDeleting(false)
      setDeleteDialogOpen(false)
    }
  }

  const approvedCount = useMemo(
    () => enrollments.filter((e) => e.status === "APPROVED").length,
    [enrollments],
  )

  const rootAlbums = useMemo(
    () =>
      albums
        .filter((a) => !a.parentAlbumId)
        .sort((a, b) => compareByNameAsc(a.name, b.name)),
    [albums],
  )

  const totalPhotos = useMemo(
    () => rootAlbums.reduce((sum, album) => sum + album.totalPhotos, 0),
    [rootAlbums],
  )

  const lastUpdated = useMemo(() => {
    const timestamps = [
      event?.createdAt.getTime() ?? 0,
      ...enrollments.map((row) =>
        row.reviewed_at
          ? new Date(row.reviewed_at).getTime()
          : new Date(row.created_at).getTime(),
      ),
    ]
    return new Date(Math.max(...timestamps))
  }, [event, enrollments])

  const handleCopyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(getEventShareUrl(eventId))
      setLinkCopied(true)
      window.setTimeout(() => setLinkCopied(false), 2500)
    } catch {
      toast.error("Não foi possível copiar o link")
    }
  }

  const foldersByAlbum = useMemo(() => {
    const acc = albums.reduce<Record<string, Album[]>>((map, a) => {
      if (a.parentAlbumId) {
        const pid = a.parentAlbumId
        if (!map[pid]) map[pid] = []
        map[pid].push(a)
      }
      return map
    }, {})
    for (const pid of Object.keys(acc)) {
      acc[pid].sort((a, b) => compareByNameAsc(a.name, b.name))
    }
    return acc
  }, [albums])

  return (
    <ProtectedRoute allowedRoles={["PHOTOGRAPHER", "ADMIN"]}>
      <PageShell>
        {loading || !event ? (
          <div className="flex justify-center py-24">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <>
            <main className={PAGE_MAIN_CLASS}>
              <div className="mb-4">
                <Button variant="outline" size="sm" asChild>
                  <Link href="/eventos">← Meus eventos</Link>
                </Button>
              </div>

              <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <div className="space-y-3">
                  <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{event.name}</h1>
                  <div className="flex flex-wrap items-center gap-2">
                    {event.status === "PUBLISHED" ? (
                      <Badge className="border-success/30 bg-success/10 text-success hover:bg-success/10">
                        <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
                        Publicado
                      </Badge>
                    ) : (
                      <Badge variant="secondary">{eventStatusLabel(event.status)}</Badge>
                    )}
                    {event.acceptsEnrollments && event.status === "PUBLISHED" ? (
                      <Badge className="border-success/30 bg-success/10 text-success hover:bg-success/10">
                        <Users className="mr-1 h-3.5 w-3.5" />
                        Inscrições abertas
                      </Badge>
                    ) : null}
                    {pendingCount > 0 ? (
                      <Badge variant="destructive">{pendingCount} pendente(s)</Badge>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted-foreground">
                    <span className="inline-flex items-center gap-1.5">
                      <Users className="h-4 w-4" />
                      {approvedCount} fotógrafo{approvedCount === 1 ? "" : "s"} inscrito
                      {approvedCount === 1 ? "" : "s"}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Camera className="h-4 w-4" />
                      {totalPhotos} foto{totalPhotos === 1 ? "" : "s"} enviada
                      {totalPhotos === 1 ? "" : "s"}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button size="sm" onClick={() => setEventEditOpen(true)}>
                    <Pencil className="mr-2 h-4 w-4" />
                    Editar evento
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setPageTab("photographers")
                      if (pendingCount > 0) {
                        setEnrollmentsTab("PENDING")
                        setEnrollmentsOpen(true)
                      }
                    }}
                  >
                    <UserCheck className="mr-2 h-4 w-4" />
                    Inscrições
                    {pendingCount > 0 ? ` (${pendingCount})` : ""}
                  </Button>
                  {event.status === "DRAFT" ? (
                    <Button size="sm" variant="outline" onClick={handlePublish} disabled={publishing}>
                      {publishing ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <>
                          <Globe className="mr-2 h-4 w-4" />
                          Publicar
                        </>
                      )}
                    </Button>
                  ) : null}
                  {event.status === "PUBLISHED" ? (
                    <Button size="sm" variant="outline" onClick={handleArchive} disabled={publishing}>
                      Arquivar
                    </Button>
                  ) : null}
                  <Button
                    size="sm"
                    variant="outline"
                    className="text-destructive hover:text-destructive"
                    onClick={() => setDeleteDialogOpen(true)}
                    disabled={deleting}
                  >
                    <Trash2 className="mr-2 h-4 w-4" />
                    Excluir
                  </Button>
                </div>
              </div>

              <Tabs
                value={pageTab}
                onValueChange={(value) => setPageTab(value as "overview" | "photographers")}
                className="mb-6"
              >
                <TabsList className="bg-secondary">
                  <TabsTrigger value="overview">Visão geral</TabsTrigger>
                  <TabsTrigger value="photographers" className="gap-1.5">
                    Fotógrafos inscritos
                    {enrollments.length > 0 ? (
                      <Badge variant="secondary" className="h-5 min-w-5 px-1.5 text-[10px]">
                        {enrollments.length}
                      </Badge>
                    ) : null}
                    {pendingCount > 0 ? (
                      <Badge variant="destructive" className="h-5 min-w-5 px-1.5 text-[10px]">
                        {pendingCount}
                      </Badge>
                    ) : null}
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="overview" className="mt-4 space-y-6">
              <div className="grid gap-4 lg:grid-cols-[minmax(240px,320px)_1fr]">
                <Card>
                  <CardContent className="p-4">
                    <EventCoverSettings
                      event={event}
                      disabled={event.status === "ARCHIVED"}
                      onUpdated={setEvent}
                    />
                  </CardContent>
                </Card>

                <div className="space-y-4">
                  <Card>
                    <CardContent className="space-y-5 p-4">
                      <h2 className="text-sm font-semibold">Inscrições de fotógrafos</h2>

                      <div className="flex items-start justify-between gap-4">
                        <div className="space-y-1">
                          <Label htmlFor="accepts-enrollments" className="text-sm font-medium">
                            Permitir novas inscrições
                          </Label>
                          <p className="text-sm text-muted-foreground">
                            Fotógrafos podem solicitar participação neste evento.
                          </p>
                        </div>
                        <Switch
                          id="accepts-enrollments"
                          checked={event.acceptsEnrollments}
                          onCheckedChange={handleToggleEnrollments}
                          disabled={event.status === "ARCHIVED"}
                          className="mt-1 shrink-0"
                        />
                      </div>

                      <div className="space-y-3 border-t border-border/60 pt-4">
                        <p className="text-sm font-medium">Convide fotógrafos</p>
                        <Input
                          id="event-share-link"
                          readOnly
                          value={getEventShareUrl(event.id)}
                          className="bg-secondary font-mono text-xs"
                        />
                        <div className="flex flex-wrap gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => void handleCopyShareLink()}
                          >
                            <Copy className="mr-2 h-4 w-4" />
                            Copiar link
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => void shareEventLink(event.id, event.name)}
                          >
                            <Share2 className="mr-2 h-4 w-4" />
                            Compartilhar
                          </Button>
                        </div>
                        {linkCopied ? (
                          <p className="text-xs text-success">Link copiado!</p>
                        ) : (
                          <p className="text-xs text-muted-foreground">
                            {event.status === "PUBLISHED"
                              ? "Envie este link para fotógrafos se inscreverem no evento."
                              : "Publique o evento para o link aceitar inscrições de fotógrafos."}
                          </p>
                        )}
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardContent className="space-y-4 p-4">
                      <h2 className="text-sm font-semibold">Informações rápidas</h2>
                      <div className="grid gap-4 sm:grid-cols-3">
                        <div className="space-y-1">
                          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                            <Calendar className="h-3.5 w-3.5" />
                            Criado em
                          </p>
                          <p className="text-sm font-medium">{formatEventDate(event.createdAt)}</p>
                        </div>
                        <div className="space-y-1">
                          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                            <Clock className="h-3.5 w-3.5" />
                            Última atualização
                          </p>
                          <p className="text-sm font-medium">{formatEventDate(lastUpdated)}</p>
                        </div>
                        <div className="space-y-1">
                          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                            <User className="h-3.5 w-3.5" />
                            Criado por
                          </p>
                          <p className="text-sm font-medium">
                            {event.organizerName || user?.name || user?.email || "—"}
                          </p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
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
                              {album.allowFreeDownload
                                ? " · Grátis"
                                : album.pricePerPhoto != null
                                  ? ` · R$ ${album.pricePerPhoto.toFixed(2)}/foto`
                                  : null}
                            </p>
                          </div>
                          <div className="flex gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setEditingAlbum(album)}
                            >
                              <Pencil className="mr-2 h-4 w-4" />
                              Editar
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() =>
                                setFolderParent({ id: album.id, name: album.name })
                              }
                            >
                              <FolderPlus className="mr-2 h-4 w-4" />
                              Nova pasta
                            </Button>
                            <Button variant="secondary" size="sm" asChild>
                              <Link href={`/album/${album.id}`}>Abrir</Link>
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              className="text-destructive hover:text-destructive"
                              onClick={() => setAlbumToDelete(album)}
                            >
                              <Trash2 className="mr-2 h-4 w-4" />
                              Excluir
                            </Button>
                          </div>
                        </div>
                        {(foldersByAlbum[album.id] ?? []).length > 0 ? (
                          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                            {(foldersByAlbum[album.id] ?? []).map((folder) => (
                              <li key={folder.id}>
                                <div className="flex items-center gap-1 rounded-md border p-1 hover:bg-muted/50">
                                  <Link
                                    href={`/album/${folder.id}`}
                                    className="flex min-w-0 flex-1 items-center gap-2 p-2 text-sm"
                                  >
                                    <Calendar className="h-4 w-4 shrink-0 text-muted-foreground" />
                                    <span className="truncate">
                                      {folder.name} · {folder.date.toLocaleDateString("pt-BR")}
                                    </span>
                                  </Link>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-8 w-8 shrink-0"
                                    aria-label={`Editar pasta ${folder.name}`}
                                    onClick={() => setEditingAlbum(folder)}
                                  >
                                    <Pencil className="h-4 w-4" />
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-8 w-8 shrink-0 text-destructive hover:text-destructive"
                                    aria-label={`Excluir pasta ${folder.name}`}
                                    onClick={() => setAlbumToDelete(folder)}
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </Button>
                                </div>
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
                </TabsContent>

                <TabsContent value="photographers" className="mt-4">
                  <Card>
                    <CardContent className="space-y-4 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h2 className="text-base font-semibold">Fotógrafos inscritos</h2>
                          <p className="text-sm text-muted-foreground">
                            {enrollments.length === 0
                              ? "Nenhum fotógrafo inscrito ainda."
                              : `${enrollments.length} inscrição${enrollments.length === 1 ? "" : "ões"} · ${approvedCount} aprovada${approvedCount === 1 ? "" : "s"}`}
                          </p>
                        </div>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setEnrollmentsTab(pendingCount > 0 ? "PENDING" : "APPROVED")
                            setEnrollmentsOpen(true)
                          }}
                        >
                          <UserCheck className="mr-2 h-4 w-4" />
                          Gerenciar inscrições
                        </Button>
                      </div>
                      {enrollments.length > 0 ? (
                        <ul className="divide-y rounded-md border">
                          {enrollments.map((row) => (
                            <li
                              key={row.id}
                              className="flex flex-col gap-1 px-3 py-3 text-sm sm:flex-row sm:items-center sm:justify-between"
                            >
                              <div className="min-w-0">
                                <p className="truncate font-medium">{row.user_email}</p>
                                <p className="text-xs text-muted-foreground">
                                  Solicitado em{" "}
                                  {new Date(row.created_at).toLocaleDateString("pt-BR")}
                                  {row.reviewed_at
                                    ? ` · Analisado em ${new Date(row.reviewed_at).toLocaleDateString("pt-BR")}`
                                    : null}
                                </p>
                              </div>
                              <Badge
                                variant="outline"
                                className={enrollmentStatusBadgeClass(row.status)}
                              >
                                {enrollmentStatusLabel(row.status)}
                              </Badge>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <div className="rounded-md border border-dashed py-10 text-center text-sm text-muted-foreground">
                          <Users className="mx-auto mb-2 h-8 w-8 opacity-50" />
                          <p>Nenhum fotógrafo inscrito neste evento.</p>
                          <p className="mt-1 text-xs">
                            Compartilhe o link de inscrição na aba Visão geral.
                          </p>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </TabsContent>
              </Tabs>
            </main>
          </>
        )}

        <EventFormDialog
          open={eventEditOpen}
          onOpenChange={setEventEditOpen}
          editingEvent={event}
          onSuccess={(updated) => {
            setEvent(updated)
            setEventEditOpen(false)
          }}
        />

        <EventEnrollmentsDialog
          eventId={eventId}
          eventName={event?.name ?? "Evento"}
          open={enrollmentsOpen}
          onOpenChange={setEnrollmentsOpen}
          initialTab={enrollmentsTab}
          onChanged={load}
        />

        <AlbumFormDialog
          open={albumDialogOpen}
          onOpenChange={setAlbumDialogOpen}
          eventContext={event ? { eventId, eventName: event.name } : null}
          onSuccess={load}
        />

        <AlbumFormDialog
          open={!!editingAlbum}
          onOpenChange={(open) => !open && setEditingAlbum(null)}
          editingAlbum={editingAlbum}
          onSuccess={() => {
            setEditingAlbum(null)
            void load()
          }}
        />

        <AlbumFormDialog
          open={!!folderParent}
          onOpenChange={(open) => !open && setFolderParent(null)}
          parentForSubalbum={folderParent}
          eventContext={event ? { eventId, eventName: event.name } : null}
          onSuccess={() => {
            setFolderParent(null)
            void load()
          }}
        />

        <ConfirmDialog
          open={!!albumToDelete}
          onOpenChange={(open) => !open && setAlbumToDelete(null)}
          title={albumToDelete?.parentAlbumId ? "Excluir pasta" : "Excluir álbum"}
          description={
            albumToDelete
              ? albumDeleteDescription(
                  albumToDelete,
                  albumToDelete.parentAlbumId
                    ? 0
                    : (foldersByAlbum[albumToDelete.id] ?? []).length,
                )
              : ""
          }
          confirmText={deletingAlbum ? "Excluindo…" : "Excluir"}
          cancelText="Cancelar"
          variant="destructive"
          onConfirm={handleConfirmDeleteAlbum}
        />

        <ConfirmDialog
          open={deleteDialogOpen}
          onOpenChange={setDeleteDialogOpen}
          title="Excluir evento"
          description={
            event
              ? `Tem certeza que deseja excluir "${event.name}"? Os ${event.albumCount} álbum(ns) e pastas deste evento também serão removidos. Esta ação não pode ser desfeita.`
              : "Tem certeza que deseja excluir este evento?"
          }
          confirmText={deleting ? "Excluindo…" : "Excluir"}
          cancelText="Cancelar"
          variant="destructive"
          onConfirm={handleDeleteEvent}
        />
      </PageShell>
    </ProtectedRoute>
  )
}
