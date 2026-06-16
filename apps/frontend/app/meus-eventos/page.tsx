"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { Calendar, ClipboardList, Loader2, MapPin, Plus } from "lucide-react"
import { ProtectedRoute } from "@/components/protected-route"
import { PageHero } from "@/components/page-hero"
import { PageShell } from "@/components/page-shell"
import { PAGE_MAIN_CLASS } from "@/lib/page-layout"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { EnrollmentCard } from "@/components/enrollment-card"
import { fetchMyEvents, eventStatusLabel, type Event } from "@/lib/api/events"
import {
  fetchMyEventEnrollments,
  type EventEnrollmentView,
  type EnrollmentStatus,
} from "@/lib/api/event-enrollments"
import { EventFormDialog } from "@/components/event-form-dialog"
import { toast } from "@/lib/utils/toast"
import { cn } from "@/lib/utils"

type TabValue = "meus" | "inscritos"
type EnrollmentFilter = "all" | EnrollmentStatus

const ENROLLMENT_FILTERS: { value: EnrollmentFilter; label: string }[] = [
  { value: "all", label: "Todas" },
  { value: "PENDING", label: "Aguardando" },
  { value: "APPROVED", label: "Aprovadas" },
  { value: "REJECTED", label: "Recusadas" },
]

const STATUS_ORDER: Record<EnrollmentStatus, number> = {
  PENDING: 0,
  APPROVED: 1,
  REJECTED: 2,
}

export default function MeusEventosPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const tabParam = searchParams.get("tab")
  const activeTab: TabValue = tabParam === "inscritos" ? "inscritos" : "meus"

  const [ownedEvents, setOwnedEvents] = useState<Event[]>([])
  const [enrollments, setEnrollments] = useState<EventEnrollmentView[]>([])
  const [enrollmentFilter, setEnrollmentFilter] = useState<EnrollmentFilter>("all")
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

  const pendingCount = enrollments.filter((e) => e.status === "PENDING").length
  const approvedCount = enrollments.filter((e) => e.status === "APPROVED").length
  const rejectedCount = enrollments.filter((e) => e.status === "REJECTED").length

  const filteredEnrollments = useMemo(() => {
    const list =
      enrollmentFilter === "all"
        ? enrollments
        : enrollments.filter((e) => e.status === enrollmentFilter)
    return [...list].sort((a, b) => {
      const byStatus = STATUS_ORDER[a.status] - STATUS_ORDER[b.status]
      if (byStatus !== 0) return byStatus
      return b.createdAt.getTime() - a.createdAt.getTime()
    })
  }, [enrollments, enrollmentFilter])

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
                    <div className="space-y-5">
                      <div className="flex flex-wrap items-center gap-2">
                        {ENROLLMENT_FILTERS.map((filter) => {
                          const count =
                            filter.value === "all"
                              ? enrollments.length
                              : filter.value === "PENDING"
                                ? pendingCount
                                : filter.value === "APPROVED"
                                  ? approvedCount
                                  : rejectedCount
                          const active = enrollmentFilter === filter.value
                          return (
                            <Button
                              key={filter.value}
                              type="button"
                              size="sm"
                              variant={active ? "default" : "outline"}
                              className={cn(
                                "rounded-full",
                                active && "bg-brand text-brand-foreground hover:bg-brand-hover",
                              )}
                              onClick={() => setEnrollmentFilter(filter.value)}
                            >
                              {filter.label}
                              {count > 0 ? (
                                <span className="ml-1.5 text-xs opacity-80">({count})</span>
                              ) : null}
                            </Button>
                          )
                        })}
                      </div>

                      {pendingCount > 0 && enrollmentFilter !== "APPROVED" && enrollmentFilter !== "REJECTED" ? (
                        <p className="text-sm text-muted-foreground">
                          {pendingCount} inscrição(ões) aguardando aprovação do organizador.
                        </p>
                      ) : null}
                      {approvedCount > 0 && enrollmentFilter !== "PENDING" && enrollmentFilter !== "REJECTED" ? (
                        <p className="text-sm text-muted-foreground">
                          {approvedCount} aprovada(s) — use &quot;Enviar fotos&quot; para publicar nas pastas.
                        </p>
                      ) : null}

                      {filteredEnrollments.length === 0 ? (
                        <Card>
                          <CardContent className="py-10 text-center text-muted-foreground">
                            <p>Nenhuma inscrição neste filtro.</p>
                          </CardContent>
                        </Card>
                      ) : (
                        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                          {filteredEnrollments.map((enrollment) => (
                            <EnrollmentCard key={enrollment.id} enrollment={enrollment} />
                          ))}
                        </div>
                      )}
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
