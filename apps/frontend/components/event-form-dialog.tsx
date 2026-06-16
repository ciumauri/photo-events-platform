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
import {
  createEvent,
  updateEvent,
  type Event,
  type EventCreatePayload,
  type EventUpdatePayload,
} from "@/lib/api/events"
import { toast } from "@/lib/utils/toast"

interface EventFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  editingEvent?: Event | null
  onSuccess?: (event: Event) => void
}

function toDateInputValue(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

export function EventFormDialog({
  open,
  onOpenChange,
  editingEvent,
  onSuccess,
}: EventFormDialogProps) {
  const isEditing = Boolean(editingEvent)
  const [name, setName] = useState("")
  const [startDate, setStartDate] = useState("")
  const [endDate, setEndDate] = useState("")
  const [location, setLocation] = useState("")
  const [description, setDescription] = useState("")
  const [acceptsEnrollments, setAcceptsEnrollments] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return

    if (editingEvent) {
      setName(editingEvent.name)
      setStartDate(toDateInputValue(editingEvent.startDate))
      setEndDate(editingEvent.endDate ? toDateInputValue(editingEvent.endDate) : "")
      setLocation(editingEvent.location || "")
      setDescription(editingEvent.description || "")
      setAcceptsEnrollments(editingEvent.acceptsEnrollments)
    } else {
      setName("")
      setStartDate("")
      setEndDate("")
      setLocation("")
      setDescription("")
      setAcceptsEnrollments(false)
    }
    setError(null)
  }, [open, editingEvent])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (!name.trim() || !startDate) {
      setError("Preencha o nome e a data de início do evento.")
      return
    }

    setSubmitting(true)
    try {
      const basePayload: EventCreatePayload = {
        name: name.trim(),
        start_date: new Date(`${startDate}T12:00:00`).toISOString(),
        end_date: endDate ? new Date(`${endDate}T12:00:00`).toISOString() : undefined,
        location: location.trim() || undefined,
        description: description.trim() || undefined,
        accepts_enrollments: acceptsEnrollments,
      }

      let saved: Event
      if (editingEvent) {
        const updatePayload: EventUpdatePayload = basePayload
        saved = await updateEvent(editingEvent.id, updatePayload)
        toast.success("Evento atualizado", {
          description: "As alterações foram salvas.",
        })
      } else {
        saved = await createEvent({ ...basePayload, status: "DRAFT" })
        toast.success("Evento criado", {
          description: `${saved.name} — agora adicione álbuns com preço e categoria.`,
        })
      }

      onOpenChange(false)
      onSuccess?.(saved)
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Erro ao salvar evento"
      setError(msg)
      toast.error(isEditing ? "Não foi possível atualizar o evento" : "Não foi possível criar o evento", {
        description: msg,
      })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEditing ? "Editar evento" : "Novo evento"}</DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Atualize nome, datas, local e descrição do evento. Preço e categoria ficam em cada álbum."
              : "Só dados do evento (ex.: São João 2026). Preço, categoria e vitrine ficam em cada álbum (ex.: São Gonçalo)."}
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
              disabled={editingEvent?.status === "ARCHIVED"}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : isEditing ? (
                "Salvar alterações"
              ) : (
                "Criar evento"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
