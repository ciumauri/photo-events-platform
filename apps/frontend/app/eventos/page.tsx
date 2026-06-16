"use client"

import { useEffect, useMemo, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { ProtectedRoute } from "@/components/protected-route"
import { PageHero } from "@/components/page-hero"
import { PageShell } from "@/components/page-shell"
import { PAGE_MAIN_CLASS } from "@/lib/page-layout"
import { EventHubNav } from "@/components/event-hub-nav"
import { AvailableEventsPanel } from "@/components/event-hub/available-events-panel"
import { EnrollmentsPanel } from "@/components/event-hub/enrollments-panel"
import { OwnedEventsPanel } from "@/components/event-hub/owned-events-panel"
import { UploadAlbumsPanel } from "@/components/event-hub/upload-albums-panel"
import { EventFormDialog } from "@/components/event-form-dialog"
import { eventHubMeta, parseEventHubTab } from "@/lib/event-hub"

export default function EventosPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const tab = useMemo(() => parseEventHubTab(searchParams.get("tab")), [searchParams])
  const meta = eventHubMeta(tab)
  const [createOpen, setCreateOpen] = useState(false)

  useEffect(() => {
    const legacyEventId = searchParams.get("evento")?.trim()
    if (legacyEventId) {
      router.replace(`/evento/${legacyEventId}`)
    }
  }, [router, searchParams])

  return (
    <ProtectedRoute allowedRoles={["PHOTOGRAPHER", "ADMIN"]}>
      <PageShell>
        <PageHero title={meta.title} description={meta.description} />
        <main className={PAGE_MAIN_CLASS}>
          <EventHubNav activeTab={tab} />

          {tab === "disponiveis" ? <AvailableEventsPanel /> : null}
          {tab === "inscritos" ? <EnrollmentsPanel /> : null}
          {tab === "meus" ? <OwnedEventsPanel onCreateClick={() => setCreateOpen(true)} /> : null}
          {tab === "enviar" ? <UploadAlbumsPanel /> : null}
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
