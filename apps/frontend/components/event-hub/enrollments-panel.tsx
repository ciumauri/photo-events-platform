"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { ClipboardList, Loader2 } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { EnrollmentCard } from "@/components/enrollment-card"
import {
  fetchMyEventEnrollments,
  type EventEnrollmentView,
  type EnrollmentStatus,
} from "@/lib/api/event-enrollments"
import { eventHubHref } from "@/lib/event-hub"
import { toast } from "@/lib/utils/toast"
import { cn, compareByNameAsc } from "@/lib/utils"
import { useRefreshOnVisible } from "@/lib/hooks/use-refresh-on-visible"
import { CARD_GRID_CLASS } from "@/lib/page-layout"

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

export function EnrollmentsPanel() {
  const [enrollments, setEnrollments] = useState<EventEnrollmentView[]>([])
  const [enrollmentFilter, setEnrollmentFilter] = useState<EnrollmentFilter>("all")
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  const load = useCallback(async (options?: { silent?: boolean }) => {
    if (!options?.silent) {
      setLoading(true)
    }
    setLoadError(null)
    try {
      const next = await fetchMyEventEnrollments()
      if (options?.silent) {
        setEnrollments((prev) => {
          for (const row of next) {
            if (row.status !== "APPROVED") continue
            const wasPending = prev.some(
              (p) => p.eventId === row.eventId && p.status === "PENDING",
            )
            if (wasPending) {
              toast.success(`Inscrição aprovada: ${row.eventName}`, {
                description: 'Você já pode enviar fotos em "Álbuns para enviar".',
              })
            }
          }
          return next
        })
      } else {
        setEnrollments(next)
      }
    } catch (e) {
      if (!options?.silent) {
        setEnrollments([])
      }
      const msg = e instanceof Error ? e.message : "Erro ao carregar inscrições"
      if (!options?.silent) {
        setLoadError(msg)
        toast.error("Não foi possível carregar suas inscrições", { description: msg })
      }
    } finally {
      if (!options?.silent) {
        setLoading(false)
      }
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  useRefreshOnVisible(useCallback(() => load({ silent: true }), [load]))

  useEffect(() => {
    const hasPending = enrollments.some((e) => e.status === "PENDING")
    if (!hasPending) return
    const interval = setInterval(() => void load({ silent: true }), 30_000)
    return () => clearInterval(interval)
  }, [enrollments, load])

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
      return compareByNameAsc(a.eventName, b.eventName)
    })
  }, [enrollments, enrollmentFilter])

  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (loadError) {
    return (
      <Card>
        <CardContent className="py-12 text-center text-muted-foreground">
          <p className="text-destructive">{loadError}</p>
          <Button variant="outline" size="sm" className="mt-4" onClick={() => void load()}>
            Tentar novamente
          </Button>
        </CardContent>
      </Card>
    )
  }

  if (enrollments.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center py-12 text-center text-muted-foreground">
          <ClipboardList className="mb-3 h-12 w-12 opacity-50" />
          <p className="font-medium text-foreground">Nenhuma inscrição ainda</p>
          <p className="mt-2 max-w-sm text-sm">
            Inscreva-se em eventos abertos. Após aprovação do organizador, envie fotos nas pastas
            do álbum.
          </p>
          <Button className="mt-6" size="sm" asChild>
            <Link href={eventHubHref("disponiveis")}>Ver eventos disponíveis</Link>
          </Button>
        </CardContent>
      </Card>
    )
  }

  return (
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
          {approvedCount} aprovada(s) — use &quot;Álbuns para enviar&quot; para publicar nas pastas.
        </p>
      ) : null}

      {filteredEnrollments.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-muted-foreground">
            <p>Nenhuma inscrição neste filtro.</p>
          </CardContent>
        </Card>
      ) : (
        <div className={CARD_GRID_CLASS}>
          {filteredEnrollments.map((enrollment) => (
            <EnrollmentCard key={enrollment.id} enrollment={enrollment} />
          ))}
        </div>
      )}
    </div>
  )
}
