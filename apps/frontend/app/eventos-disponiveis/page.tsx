"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { Calendar, Loader2, MapPin, UserPlus } from "lucide-react"
import { ProtectedRoute } from "@/components/protected-route"
import { PageHero } from "@/components/page-hero"
import { PageShell } from "@/components/page-shell"
import { PAGE_MAIN_CLASS } from "@/lib/page-layout"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { AlbumCoverMedia } from "@/components/album-cover-media"
import { ALBUM_DEFAULT_COVER_IMAGE } from "@/lib/api/albums"
import { enrollInEvent, fetchMyEventEnrollments } from "@/lib/api/event-enrollments"
import { fetchAvailableEventsFromApi, type Event } from "@/lib/api/events"
import { EventEnrollmentDetailSheet } from "@/components/event-enrollment-detail-sheet"
import { toast } from "@/lib/utils/toast"
import { useAuth } from "@/lib/contexts/auth-context"

export default function EventosDisponiveisPage() {
  const { user } = useAuth()
  const [events, setEvents] = useState<Event[]>([])
  const [enrollmentEventIds, setEnrollmentEventIds] = useState<Set<string>>(new Set())
  const [loading, setLoading] = useState(true)
  const [submittingId, setSubmittingId] = useState<string | null>(null)
  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null)
  const [detailOpen, setDetailOpen] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [ev, mine] = await Promise.all([
        fetchAvailableEventsFromApi(),
        user ? fetchMyEventEnrollments().catch(() => []) : Promise.resolve([]),
      ])
      setEvents(ev)
      setEnrollmentEventIds(
        new Set(
          mine
            .filter((e) => e.status === "PENDING" || e.status === "APPROVED")
            .map((e) => e.event_id),
        ),
      )
    } catch {
      setEvents([])
    } finally {
      setLoading(false)
    }
  }, [user])

  useEffect(() => {
    load()
  }, [load])

  const handleEnroll = async (eventId: string) => {
    setSubmittingId(eventId)
    try {
      await enrollInEvent(eventId)
      toast.success("Inscrição enviada", {
        description: "Aguarde a aprovação do organizador do evento.",
      })
      await load()
      setDetailOpen(false)
    } catch (e) {
      toast.error("Não foi possível inscrever-se", {
        description: e instanceof Error ? e.message : "Tente novamente.",
      })
    } finally {
      setSubmittingId(null)
    }
  }

  const openDetail = (event: Event) => {
    setSelectedEvent(event)
    setDetailOpen(true)
  }

  return (
    <ProtectedRoute allowedRoles={["PHOTOGRAPHER", "ADMIN"]}>
      <PageShell>
        <PageHero
          title="Eventos disponíveis"
          description="Inscreva-se em eventos abertos. O organizador precisa autorizar antes de você enviar fotos."
        />
        <main className={PAGE_MAIN_CLASS}>
          <div className="mb-6 flex flex-wrap gap-2">
            <Button variant="outline" size="sm" asChild>
              <Link href="/meus-eventos?tab=inscritos">Minhas inscrições</Link>
            </Button>
            <Button variant="outline" size="sm" asChild>
              <Link href="/albuns-para-enviar">Álbuns para enviar</Link>
            </Button>
          </div>

          {loading ? (
            <div className="flex justify-center py-16">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : events.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center text-muted-foreground">
                <UserPlus className="mx-auto mb-3 h-10 w-10 opacity-50" />
                <p>Nenhum evento aberto para inscrição no momento.</p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {events.map((event) => {
                const enrolled = enrollmentEventIds.has(event.id)
                return (
                  <Card
                    key={event.id}
                    className="cursor-pointer overflow-hidden transition-shadow hover:shadow-md"
                    onClick={() => openDetail(event)}
                  >
                    <div className="relative aspect-video overflow-hidden bg-secondary">
                      <AlbumCoverMedia
                        src={event.coverImage || ALBUM_DEFAULT_COVER_IMAGE}
                        alt={event.name}
                        imageClassName="object-cover"
                      />
                    </div>
                    <CardContent className="space-y-3 p-4">
                      <h2 className="font-semibold line-clamp-2">{event.name}</h2>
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
                        Organizador: {event.organizerName || event.organizerSlug}
                      </p>
                      {enrolled ? (
                        <Badge variant="secondary" className="w-full justify-center py-1.5">
                          Inscrição enviada ou aprovada
                        </Badge>
                      ) : (
                        <Button
                          className="w-full"
                          size="sm"
                          disabled={submittingId === event.id}
                          onClick={(e) => {
                            e.stopPropagation()
                            openDetail(event)
                          }}
                        >
                          Ver detalhes e inscrever-se
                        </Button>
                      )}
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          )}
        </main>

        <EventEnrollmentDetailSheet
          event={selectedEvent}
          open={detailOpen}
          onOpenChange={setDetailOpen}
          enrolled={selectedEvent ? enrollmentEventIds.has(selectedEvent.id) : false}
          enrolling={selectedEvent != null && submittingId === selectedEvent.id}
          onEnroll={() => selectedEvent && handleEnroll(selectedEvent.id)}
        />
      </PageShell>
    </ProtectedRoute>
  )
}
