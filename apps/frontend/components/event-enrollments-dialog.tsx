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
import { Badge } from "@/components/ui/badge"
import { Loader2 } from "lucide-react"
import { toast } from "@/lib/utils/toast"
import {
  approveEventEnrollment,
  enrollmentStatusBadgeClass,
  enrollmentStatusLabel,
  fetchEventEnrollments,
  rejectEventEnrollment,
  type EnrollmentStatus,
  type EventEnrollment,
} from "@/lib/api/event-enrollments"
import { cn } from "@/lib/utils"

type EnrollmentTab = "PENDING" | "APPROVED" | "REJECTED"

interface EventEnrollmentsDialogProps {
  eventId: string
  eventName: string
  open: boolean
  onOpenChange: (open: boolean) => void
  onChanged?: () => void
  initialTab?: EnrollmentTab
}

const TAB_LABEL: Record<EnrollmentTab, string> = {
  PENDING: "Pendentes",
  APPROVED: "Aprovados",
  REJECTED: "Recusados",
}

export function EventEnrollmentsDialog({
  eventId,
  eventName,
  open,
  onOpenChange,
  onChanged,
  initialTab = "PENDING",
}: EventEnrollmentsDialogProps) {
  const [tab, setTab] = useState<EnrollmentTab>(initialTab)
  const [rows, setRows] = useState<EventEnrollment[]>([])
  const [loading, setLoading] = useState(false)
  const [actingId, setActingId] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setRows(await fetchEventEnrollments(eventId, tab))
    } catch (e) {
      toast.error("Erro ao carregar inscrições", {
        description: e instanceof Error ? e.message : "Tente novamente.",
      })
    } finally {
      setLoading(false)
    }
  }, [eventId, tab])

  useEffect(() => {
    if (open) setTab(initialTab)
  }, [open, initialTab])

  useEffect(() => {
    if (open) void load()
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
            Gerencie fotógrafos inscritos em{" "}
            <span className="font-medium text-foreground">{eventName}</span>. Aprovados podem
            enviar fotos em qualquer pasta do evento.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-wrap gap-2">
          {(Object.keys(TAB_LABEL) as EnrollmentTab[]).map((key) => (
            <Button
              key={key}
              type="button"
              size="sm"
              variant={tab === key ? "default" : "outline"}
              onClick={() => setTab(key)}
            >
              {TAB_LABEL[key]}
            </Button>
          ))}
        </div>

        {loading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : rows.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            {tab === "PENDING"
              ? "Nenhuma inscrição pendente no momento."
              : tab === "APPROVED"
                ? "Nenhum fotógrafo aprovado ainda."
                : "Nenhuma inscrição recusada."}
          </p>
        ) : (
          <ul className="max-h-[min(50vh,360px)] divide-y overflow-y-auto rounded-md border">
            {rows.map((row) => (
              <li
                key={row.id}
                className="flex flex-col gap-2 px-3 py-3 text-sm sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium">{row.user_email}</p>
                  <p className="text-xs text-muted-foreground">
                    Solicitado em {new Date(row.created_at).toLocaleDateString("pt-BR")}
                    {row.reviewed_at
                      ? ` · Analisado em ${new Date(row.reviewed_at).toLocaleDateString("pt-BR")}`
                      : null}
                  </p>
                  {tab !== "PENDING" ? (
                    <Badge
                      variant="outline"
                      className={cn("mt-1.5", enrollmentStatusBadgeClass(row.status as EnrollmentStatus))}
                    >
                      {enrollmentStatusLabel(row.status as EnrollmentStatus)}
                    </Badge>
                  ) : null}
                </div>
                {tab === "PENDING" ? (
                  <div className="flex shrink-0 gap-2">
                    <Button
                      type="button"
                      size="sm"
                      disabled={actingId === row.id}
                      onClick={() => handleApprove(row.id)}
                    >
                      {actingId === row.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        "Aprovar"
                      )}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={actingId === row.id}
                      onClick={() => handleReject(row.id)}
                    >
                      Recusar
                    </Button>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  )
}
