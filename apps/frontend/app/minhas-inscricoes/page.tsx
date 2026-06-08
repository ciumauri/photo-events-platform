"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { ClipboardList, Loader2 } from "lucide-react"
import { ProtectedRoute } from "@/components/protected-route"
import { PageHero } from "@/components/page-hero"
import { PageShell } from "@/components/page-shell"
import { PAGE_MAIN_CLASS } from "@/lib/page-layout"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  enrollmentStatusLabel,
  fetchMyEventEnrollments,
  type EventEnrollment,
} from "@/lib/api/event-enrollments"

function statusVariant(status: EventEnrollment["status"]) {
  switch (status) {
    case "APPROVED":
      return "default" as const
    case "REJECTED":
      return "destructive" as const
    default:
      return "secondary" as const
  }
}

export default function MinhasInscricoesPage() {
  const [rows, setRows] = useState<EventEnrollment[]>([])
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setRows(await fetchMyEventEnrollments())
    } catch {
      setRows([])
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
          title="Minhas inscrições"
          description="Acompanhe pedidos de participação em eventos abertos."
        />
        <main className={PAGE_MAIN_CLASS}>
          <div className="mb-6">
            <Button variant="outline" size="sm" asChild>
              <Link href="/eventos-disponiveis">Ver eventos disponíveis</Link>
            </Button>
          </div>

          {loading ? (
            <div className="flex justify-center py-16">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : rows.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center text-muted-foreground">
                <ClipboardList className="mx-auto mb-3 h-10 w-10 opacity-50" />
                <p>Você ainda não se inscreveu em nenhum evento.</p>
              </CardContent>
            </Card>
          ) : (
            <ul className="divide-y rounded-lg border">
              {rows.map((row) => (
                <li key={row.id} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="font-medium">{row.event_name ?? "Evento"}</p>
                    <p className="text-xs text-muted-foreground">
                      Solicitado em {new Date(row.created_at).toLocaleDateString("pt-BR")}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={statusVariant(row.status)}>
                      {enrollmentStatusLabel(row.status)}
                    </Badge>
                    {row.status === "APPROVED" ? (
                      <Button size="sm" variant="outline" asChild>
                        <Link href="/albuns-para-enviar">Enviar fotos</Link>
                      </Button>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </main>
      </PageShell>
    </ProtectedRoute>
  )
}
