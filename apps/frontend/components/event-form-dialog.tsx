"use client"

import { useEffect, useState } from "react"
import { Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { createEvent, type Event, type EventCreatePayload } from "@/lib/api/events"
import { toast } from "@/lib/utils/toast"

interface EventFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess?: (event: Event) => void
}

export function EventFormDialog({ open, onOpenChange, onSuccess }: EventFormDialogProps) {
  const [name, setName] = useState("")
  const [startDate, setStartDate] = useState("")
  const [endDate, setEndDate] = useState("")
  const [location, setLocation] = useState("")
  const [description, setDescription] = useState("")
  const [acceptsEnrollments, setAcceptsEnrollments] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) {
      setName("")
      setStartDate("")
      setEndDate("")
      setLocation("")
      setDescription("")
      setAcceptsEnrollments(false)
      setError(null)
    }
  }, [open])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (!name.trim() || !startDate) {
      setError("Preencha o nome e a data de início do evento.")
      return
    }

    setSubmitting(true)
    try {
      const payload: EventCreatePayload = {
        name: name.trim(),
        start_date: new Date(`${startDate}T12:00:00`).toISOString(),
        end_date: endDate
          ? new Date(`${endDate}T12:00:00`).toISOString()
          : undefined,
        location: location.trim() || undefined,
        description: description.trim() || undefined,
        accepts_enrollments: acceptsEnrollments,
        status: "DRAFT",
      }
      const created = await createEvent(payload)
      toast.success("Evento criado", {
        description: `${created.name} — agora adicione álbuns com preço e categoria.`,
      })
      onOpenChange(false)
      onSuccess?.(created)
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Erro ao criar evento"
      setError(msg)
      toast.error("Não foi possível criar o evento", { description: msg })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Novo evento</DialogTitle>
          <DialogDescription>
            Só dados do evento (ex.: São João 2026). Preço, categoria e vitrine ficam em cada álbum
            (ex.: São Gonçalo).
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          {error ? (
            <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">{error}</div>
          ) : null}
          <div>
            <Label htmlFor="event-name">Nome do evento *</Label>
            <Input
              id="event-name"
              placeholder="São João 2026"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="event-start">Data de início *</Label>
              <Input
                id="event-start"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                required
              />
            </div>
            <div>
              <Label htmlFor="event-end">Data de fim (opcional)</Label>
              <Input
                id="event-end"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>
          </div>
          <div>
            <Label htmlFor="event-location">Local (opcional)</Label>
            <Input
              id="event-location"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Ex.: Região metropolitana do Rio"
            />
          </div>
          <div>
            <Label htmlFor="event-description">Descrição (opcional)</Label>
            <Input
              id="event-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Informações gerais sobre o evento"
            />
          </div>
          <div className="flex items-center justify-between gap-3 rounded-lg border p-3">
            <div>
              <Label htmlFor="event-enroll" className="cursor-pointer text-sm">
                Aceitar inscrições de fotógrafos
              </Label>
              <p className="text-xs text-muted-foreground">
                Fotógrafos pedem para participar; você aprova antes do envio de fotos.
              </p>
            </div>
            <Switch
              id="event-enroll"
              checked={acceptsEnrollments}
              onCheckedChange={setAcceptsEnrollments}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Criar evento"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
