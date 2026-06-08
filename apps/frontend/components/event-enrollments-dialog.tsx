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
import { Loader2 } from "lucide-react"
import { toast } from "@/lib/utils/toast"
import {
  approveEventEnrollment,
  fetchPendingEventEnrollments,
  rejectEventEnrollment,
  type EventEnrollment,
} from "@/lib/api/event-enrollments"

interface EventEnrollmentsDialogProps {
  eventId: string
  eventName: string
  open: boolean
  onOpenChange: (open: boolean) => void
  onChanged?: () => void
}

export function EventEnrollmentsDialog({
  eventId,
  eventName,
  open,
  onOpenChange,
  onChanged,
}: EventEnrollmentsDialogProps) {
  const [pending, setPending] = useState<EventEnrollment[]>([])
  const [loading, setLoading] = useState(false)
  const [actingId, setActingId] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setPending(await fetchPendingEventEnrollments(eventId))
    } catch (e) {
      toast.error("Erro ao carregar inscrições", {
        description: e instanceof Error ? e.message : "Tente novamente.",
      })
    } finally {
      setLoading(false)
    }
  }, [eventId])

  useEffect(() => {
    if (open) load()
  }, [open, load])

  const handleApprove = async (enrollmentId: string) => {
    setActingId(enrollmentId)
    try {
      await approveEventEnrollment(eventId, enrollmentId)
      toast.success("Inscrição aprovada", {
        description: "O fotógrafo pode enviar fotos em qualquer pasta do evento.",
      })
      await load()
      onChanged?.()
    } catch (e) {
      toast.error("Erro ao aprovar", {
        description: e instanceof Error ? e.message : "Tente novamente.",
      })
    } finally {
      setActingId(null)
    }
  }

  const handleReject = async (enrollmentId: string) => {
    setActingId(enrollmentId)
    try {
      await rejectEventEnrollment(eventId, enrollmentId)
      toast.success("Inscrição recusada")
      await load()
      onChanged?.()
    } catch (e) {
      toast.error("Erro ao recusar", {
        description: e instanceof Error ? e.message : "Tente novamente.",
      })
    } finally {
      setActingId(null)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Inscrições do evento</DialogTitle>
          <DialogDescription>
            Aprove ou recuse fotógrafos que pediram para participar de{" "}
            <span className="font-medium text-foreground">{eventName}</span>.
            Aprovados podem enviar fotos em qualquer pasta do evento.
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : pending.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            Nenhuma inscrição pendente no momento.
          </p>
        ) : (
          <ul className="divide-y rounded-md border">
            {pending.map((p) => (
              <li
                key={p.id}
                className="flex flex-col gap-2 px-3 py-3 text-sm sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="font-medium">{p.user_email}</p>
                  <p className="text-xs text-muted-foreground">
                    Solicitado em {new Date(p.created_at).toLocaleDateString("pt-BR")}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    size="sm"
                    disabled={actingId === p.id}
                    onClick={() => handleApprove(p.id)}
                  >
                    {actingId === p.id ? <Loader2 className="h-4 w-4 animate-spin" /> : "Aprovar"}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={actingId === p.id}
                    onClick={() => handleReject(p.id)}
                  >
                    Recusar
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  )
}
