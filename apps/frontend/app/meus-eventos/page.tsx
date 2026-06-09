"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { Calendar, ClipboardList, Loader2, MapPin, Plus, Upload } from "lucide-react"
import { ProtectedRoute } from "@/components/protected-route"
import { PageHero } from "@/components/page-hero"
import { PageShell } from "@/components/page-shell"
import { PAGE_MAIN_CLASS } from "@/lib/page-layout"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { fetchMyEvents, eventStatusLabel, type Event } from "@/lib/api/events"
import {
  enrollmentStatusLabel,
  fetchMyEventEnrollments,
  type EventEnrollment,
} from "@/lib/api/event-enrollments"
import { EventFormDialog } from "@/components/event-form-dialog"
import { toast } from "@/lib/utils/toast"

type TabValue = "meus" | "inscritos"

function enrollmentBadgeVariant(status: EventEnrollment["status"]) {
  switch (status) {
    case "APPROVED":
      return "default" as const
    case "REJECTED":
      return "destructive" as const
    default:
      return "secondary" as const
  }
}

export default function MeusEventosPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const tabParam = searchParams.get("tab")
  const activeTab: TabValue = tabParam === "inscritos" ? "inscritos" : "meus"

  const [ownedEvents, setOwnedEvents] = useState<Event[]>([])
  const [enrollments, setEnrollments] = useState<EventEnrollment[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [createOpen, setCreateOpen] = useState(false)

  const setTab = (tab: TabValue) => {
    const qs = tab === "inscritos" ? "?tab=inscritos" : ""
    router.replace(`/meus-eventos${qs}`, { scroll: false })
  }

  const load = useCallback(async () => {
    setLoading(true)
    setLoadError(null)
    try {
      const [owned, enrolled] = await Promise.all([
        fetchMyEvents(),
        fetchMyEventEnrollments(),
      ])
      setOwnedEvents(owned)
      setEnrollments(enrolled)
    } catch (e) {
      setOwnedEvents([])
      setEnrollments([])
      const msg = e instanceof Error ? e.message : "Erro ao carregar eventos"
      setLoadError(msg)
      toast.error("Não foi possível carregar seus eventos", { description: msg })
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const approvedCount = enrollments.filter((e) => e.status === "APPROVED").length
  const pendingCount = enrollments.filter((e) => e.status === "PENDING").length

  return (
    <ProtectedRoute allowedRoles={["PHOTOGRAPHER", "ADMIN"]}>
      <PageShell>
        <PageHero
          title="Meus eventos"
          description="Organize eventos que você criou ou acompanhe inscrições em eventos de outros organizadores."
        />
        <main className={PAGE_MAIN_CLASS}>
          <Tabs value={activeTab} onValueChange={(v) => setTab(v as TabValue)} className="space-y-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <TabsList className="w-full sm:w-auto">
                <TabsTrigger value="meus" className="flex-1 sm:flex-none">
                  Que organizo
                  {ownedEvents.length > 0 ? (
                    <span className="ml-1.5 text-xs text-muted-foreground">({ownedEvents.length})</span>
                  ) : null}
                </TabsTrigger>
                <TabsTrigger value="inscritos" className="flex-1 sm:flex-none">
                  Inscritos
                  {enrollments.length > 0 ? (
                    <span className="ml-1.5 text-xs text-muted-foreground">({enrollments.length})</span>
                  ) : null}
                </TabsTrigger>
              </TabsList>

              {activeTab === "meus" ? (
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" onClick={() => setCreateOpen(true)}>
                    <Plus className="mr-2 h-4 w-4" />
                    Novo evento
                  </Button>
                  <Button variant="outline" size="sm" asChild>
                    <Link href="/meus-albuns">Meus álbuns avulsos</Link>
                  </Button>
                </div>
              ) : (
                <Button variant="outline" size="sm" asChild>
                  <Link href="/eventos-disponiveis">Buscar eventos abertos</Link>
                </Button>
              )}
            </div>

            {loading ? (
              <div className="flex justify-center py-16">
                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
              </div>
            ) : loadError ? (
              <Card>
                <CardContent className="py-12 text-center text-muted-foreground">
                  <p className="text-destructive">{loadError}</p>
                  <Button variant="outline" size="sm" className="mt-4" onClick={() => load()}>
                    Tentar novamente
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <>
                <TabsContent value="meus" className="mt-0">
                  {ownedEvents.length === 0 ? (
                    <Card>
                      <CardContent className="flex flex-col items-center py-12 text-center text-muted-foreground">
                        <Calendar className="mb-3 h-12 w-12 opacity-50" />
                        <p className="font-medium text-foreground">Nenhum evento criado ainda</p>
                        <p className="mt-2 max-w-sm text-sm">
                          Evento agrupa vários álbuns e pastas. Ex.: São João 2026 → São Gonçalo → dia 1.
                        </p>
                        <Button className="mt-6" size="sm" onClick={() => setCreateOpen(true)}>
                          <Plus className="mr-2 h-4 w-4" />
                          Criar primeiro evento
                        </Button>
                      </CardContent>
                    </Card>
                  ) : (
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      {ownedEvents.map((event) => (
                        <Card key={event.id} className="overflow-hidden">
                          <CardContent className="space-y-3 p-4">
                            <div className="flex items-start justify-between gap-2">
                              <h2 className="font-semibold line-clamp-2">{event.name}</h2>
                              <Badge variant={event.status === "PUBLISHED" ? "default" : "secondary"}>
                                {eventStatusLabel(event.status)}
                              </Badge>
                            </div>
                            <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                              <span className="inline-flex items-center gap-1">
                                <Calendar className="h-3.5 w-3.5" />
                                {event.startDate.toLocaleDateString("pt-BR")}
                              </span>
                              {event.location ? (
                                <span className="inline-flex items-center gap-1">
                                  <MapPin className="h-3.5 w-3.5" />
                                  {event.location}
                                </span>
                              ) : null}
                            </div>
                            <p className="text-xs text-muted-foreground">
                              {event.albumCount} álbum{event.albumCount !== 1 ? "s" : ""}
                            </p>
                            <Button className="w-full" size="sm" asChild>
                              <Link href={`/meus-eventos/${event.id}`}>Gerenciar</Link>
                            </Button>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  )}
                </TabsContent>

                <TabsContent value="inscritos" className="mt-0">
                  {enrollments.length === 0 ? (
                    <Card>
                      <CardContent className="flex flex-col items-center py-12 text-center text-muted-foreground">
                        <ClipboardList className="mb-3 h-12 w-12 opacity-50" />
                        <p className="font-medium text-foreground">Nenhuma inscrição ainda</p>
                        <p className="mt-2 max-w-sm text-sm">
                          Inscreva-se em eventos abertos. Após aprovação do organizador, envie fotos nas
                          pastas do álbum.
                        </p>
                        <Button className="mt-6" size="sm" asChild>
                          <Link href="/eventos-disponiveis">Ver eventos disponíveis</Link>
                        </Button>
                      </CardContent>
                    </Card>
                  ) : (
                    <div className="space-y-4">
                      {pendingCount > 0 ? (
                        <p className="text-sm text-muted-foreground">
                          {pendingCount} inscrição(ões) aguardando aprovação do organizador.
                        </p>
                      ) : null}
                      {approvedCount > 0 ? (
                        <p className="text-sm text-muted-foreground">
                          {approvedCount} aprovada(s) — use &quot;Enviar fotos&quot; para publicar nas pastas.
                        </p>
                      ) : null}
                      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {enrollments.map((row) => (
                          <Card key={row.id} className="overflow-hidden">
                            <CardContent className="space-y-3 p-4">
                              <div className="flex items-start justify-between gap-2">
                                <h2 className="font-semibold line-clamp-2">
                                  {row.event_name ?? "Evento"}
                                </h2>
                                <Badge variant={enrollmentBadgeVariant(row.status)}>
                                  {enrollmentStatusLabel(row.status)}
                                </Badge>
                              </div>
                              <p className="text-xs text-muted-foreground">
                                Inscrito em {new Date(row.created_at).toLocaleDateString("pt-BR")}
                                {row.reviewed_at
                                  ? ` · analisado em ${new Date(row.reviewed_at).toLocaleDateString("pt-BR")}`
                                  : ""}
                              </p>
                              {row.status === "APPROVED" ? (
                                <Button className="w-full" size="sm" asChild>
                                  <Link href="/albuns-para-enviar">
                                    <Upload className="mr-2 h-4 w-4" />
                                    Enviar fotos
                                  </Link>
                                </Button>
                              ) : row.status === "PENDING" ? (
                                <p className="rounded-md border border-dashed px-3 py-2 text-xs text-muted-foreground">
                                  Aguarde o organizador autorizar seu envio de fotos.
                                </p>
                              ) : (
                                <Button className="w-full" size="sm" variant="outline" asChild>
                                  <Link href="/eventos-disponiveis">Ver outros eventos</Link>
                                </Button>
                              )}
                            </CardContent>
                          </Card>
                        ))}
                      </div>
                    </div>
                  )}
                </TabsContent>
              </>
            )}
          </Tabs>
        </main>

        <EventFormDialog
          open={createOpen}
          onOpenChange={setCreateOpen}
          onSuccess={(created) => {
            setCreateOpen(false)
            router.push(`/meus-eventos/${created.id}`)
          }}
        />
      </PageShell>
    </ProtectedRoute>
  )
}
