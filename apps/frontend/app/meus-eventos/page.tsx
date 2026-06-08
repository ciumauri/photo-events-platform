"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Calendar, Loader2, MapPin, Plus } from "lucide-react"
import { ProtectedRoute } from "@/components/protected-route"
import { PageHero } from "@/components/page-hero"
import { PageShell } from "@/components/page-shell"
import { PAGE_MAIN_CLASS } from "@/lib/page-layout"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { fetchMyEvents, eventStatusLabel, type Event } from "@/lib/api/events"
import { EventFormDialog } from "@/components/event-form-dialog"
import { toast } from "@/lib/utils/toast"

export default function MeusEventosPage() {
  const router = useRouter()
  const [events, setEvents] = useState<Event[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [createOpen, setCreateOpen] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setLoadError(null)
    try {
      setEvents(await fetchMyEvents())
    } catch (e) {
      setEvents([])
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

  return (
    <ProtectedRoute allowedRoles={["PHOTOGRAPHER", "ADMIN"]}>
      <PageShell>
        <PageHero
          title="Meus eventos"
          description="Organize eventos com vários álbuns e pastas. Ex.: São João 2026 → São Gonçalo → dia 1."
        />
        <main className={PAGE_MAIN_CLASS}>
          <div className="mb-6 flex flex-wrap gap-2">
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Novo evento
            </Button>
            <Button variant="outline" size="sm" asChild>
              <Link href="/meus-albuns">Meus álbuns avulsos</Link>
            </Button>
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
          ) : events.length === 0 ? (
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
              {events.map((event) => (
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
