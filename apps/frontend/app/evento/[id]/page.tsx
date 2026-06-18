"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { useParams, useRouter } from "next/navigation"
import { Loader2 } from "lucide-react"
import { PageHero } from "@/components/page-hero"
import { PageShell } from "@/components/page-shell"
import { PAGE_MAIN_CLASS } from "@/lib/page-layout"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { EventEnrollmentDetailSheet } from "@/components/event-enrollment-detail-sheet"
import { EventShareButton } from "@/components/event-share-button"
import { fetchEvent, eventStatusLabel, type Event } from "@/lib/api/events"
import { enrollInEvent, fetchMyEventEnrollments, type EnrollmentStatus } from "@/lib/api/event-enrollments"
import { useAuth } from "@/lib/contexts/auth-context"
import { isEventOrganizer } from "@/lib/event-organizer"
import { toast } from "@/lib/utils/toast"

export default function EventoPublicoPage() {
  const params = useParams()
  const router = useRouter()
  const eventId = String(params.id)
  const { user } = useAuth()
  const [event, setEvent] = useState<Event | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [enrollmentStatus, setEnrollmentStatus] = useState<EnrollmentStatus | null>(null)
  const [enrolling, setEnrolling] = useState(false)
  const [detailOpen, setDetailOpen] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    setLoadError(null)
    try {
      const ev = await fetchEvent(eventId)
      setEvent(ev)
    } catch (e) {
      setEvent(null)
      setLoadError(e instanceof Error ? e.message : "Evento não encontrado")
    } finally {
      setLoading(false)
    }
  }, [eventId])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    if (!user) {
      setEnrollmentStatus(null)
      return
    }
    void fetchMyEventEnrollments()
      .then((rows) => {
        const mine = rows.find(
          (row) =>
            row.eventId === eventId &&
            (row.status === "PENDING" || row.status === "APPROVED"),
        )
        setEnrollmentStatus(mine?.status ?? null)
      })
      .catch(() => setEnrollmentStatus(null))
  }, [user, eventId])

  const handleEnroll = async () => {
    if (!user) {
      router.push(`/login?next=${encodeURIComponent(`/evento/${eventId}`)}`)
      return
    }
    setEnrolling(true)
    try {
      await enrollInEvent(eventId)
      setEnrollmentStatus("PENDING")
      toast.success("Inscrição enviada", {
        description: "Aguarde a aprovação do organizador do evento.",
      })
    } catch (e) {
      toast.error("Não foi possível inscrever-se", {
        description: e instanceof Error ? e.message : "Tente novamente.",
      })
    } finally {
      setEnrolling(false)
    }
  }

  if (loading) {
    return (
      <PageShell>
        <div className="flex justify-center py-24">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      </PageShell>
    )
  }

  if (loadError || !event) {
    return (
      <PageShell>
        <main className={PAGE_MAIN_CLASS}>
          <Card>
            <CardContent className="py-12 text-center text-muted-foreground">
              <p>{loadError ?? "Evento não encontrado."}</p>
              <Button className="mt-4" variant="outline" size="sm" asChild>
                <Link href="/eventos?tab=disponiveis">Ver eventos disponíveis</Link>
              </Button>
            </CardContent>
          </Card>
        </main>
      </PageShell>
    )
  }

  const canEnroll =
    event.status === "PUBLISHED" &&
    event.acceptsEnrollments &&
    !enrollmentStatus &&
    !isEventOrganizer(user?.id, event)
  const isOrganizer = isEventOrganizer(user?.id, event)
  const isEnrolled =
    enrollmentStatus === "PENDING" || enrollmentStatus === "APPROVED"
  const isApproved = enrollmentStatus === "APPROVED"

  return (
    <PageShell>
      <PageHero
        title={event.name}
        description={
          isOrganizer
            ? "Você é o organizador deste evento — compartilhe o link com fotógrafos."
            : event.status === "PUBLISHED"
              ? "Página pública do evento — compartilhe com fotógrafos para inscrição."
              : `Status: ${eventStatusLabel(event.status)}`
        }
      />
      <main className={PAGE_MAIN_CLASS}>
        {event.status !== "PUBLISHED" ? (
          <Card>
            <CardContent className="space-y-4 py-10 text-center text-muted-foreground">
              <p>
                Este evento ainda não está publicado ou já foi arquivado. O link de
                compartilhamento ficará ativo quando o organizador publicar o evento.
              </p>
              <Button variant="outline" size="sm" asChild>
                <Link href="/eventos?tab=disponiveis">Ver eventos disponíveis</Link>
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="flex flex-wrap gap-2">
            {isOrganizer ? (
              <Button size="sm" asChild>
                <Link href={`/meus-eventos/${event.id}`}>Gerenciar evento</Link>
              </Button>
            ) : isApproved ? (
              <Button size="sm" onClick={() => setDetailOpen(true)}>
                Ver álbuns e enviar fotos
              </Button>
            ) : isEnrolled ? (
              <Button size="sm" onClick={() => setDetailOpen(true)}>
                Ver detalhes da inscrição
              </Button>
            ) : (
              <Button size="sm" onClick={() => setDetailOpen(true)}>
                Ver detalhes e inscrever-se
              </Button>
            )}
            <EventShareButton eventId={event.id} eventName={event.name} />
            {canEnroll ? (
              <Button size="sm" variant="secondary" disabled={enrolling} onClick={() => void handleEnroll()}>
                {enrolling ? <Loader2 className="h-4 w-4 animate-spin" /> : "Inscrever-se agora"}
              </Button>
            ) : null}
          </div>
        )}
      </main>

      <EventEnrollmentDetailSheet
        event={event}
        open={detailOpen && event.status === "PUBLISHED" && !isOrganizer}
        onOpenChange={setDetailOpen}
        enrollmentStatus={enrollmentStatus}
        enrolling={enrolling}
        onEnroll={() => void handleEnroll()}
      />
    </PageShell>
  )
}
