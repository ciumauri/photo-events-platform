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
import { createEvent, type EventCreatePayload } from "@/lib/api/events"
import { categoryForApiRequest } from "@/lib/api/albums"
import { fetchAlbumCategoryOptions, type AlbumCategoryOption } from "@/lib/album-categories"
import { toast } from "@/lib/utils/toast"

interface EventFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess?: () => void
}

export function EventFormDialog({ open, onOpenChange, onSuccess }: EventFormDialogProps) {
  const [name, setName] = useState("")
  const [startDate, setStartDate] = useState("")
  const [location, setLocation] = useState("")
  const [category, setCategory] = useState("")
  const [price, setPrice] = useState("")
  const [allowFree, setAllowFree] = useState(false)
  const [acceptsEnrollments, setAcceptsEnrollments] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [categoryOptions, setCategoryOptions] = useState<AlbumCategoryOption[]>([])

  useEffect(() => {
    if (!open) return
    fetchAlbumCategoryOptions()
      .then(setCategoryOptions)
      .catch(() => {})
  }, [open])

  useEffect(() => {
    if (open && categoryOptions.length && !category) {
      setCategory(categoryOptions[0].value)
    }
  }, [open, categoryOptions, category])

  const handleSubmit = async () => {
    if (!name.trim() || !startDate) {
      toast.error("Preencha nome e data de início")
      return
    }
    setSubmitting(true)
    try {
      const payload: EventCreatePayload = {
        name: name.trim(),
        start_date: new Date(`${startDate}T12:00:00`).toISOString(),
        location: location.trim() || undefined,
        category_slug: category,
        allow_free_download: allowFree,
        accepts_enrollments: acceptsEnrollments,
        status: "DRAFT",
      }
      if (!allowFree && price.trim()) {
        payload.price_per_photo = parseFloat(price.replace(",", "."))
      }
      await categoryForApiRequest(category)
      await createEvent(payload)
      toast.success("Evento criado")
      setName("")
      setStartDate("")
      setLocation("")
      setPrice("")
      onOpenChange(false)
      onSuccess?.()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao criar evento")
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
            Ex.: São João 2026. Depois adicione álbuns (São Gonçalo, Niterói…) e pastas (dia 1, dia 2…).
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label htmlFor="event-name">Nome do evento</Label>
            <Input
              id="event-name"
              placeholder="São João 2026"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="event-start">Data de início</Label>
            <Input
              id="event-start"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="event-location">Local (opcional)</Label>
            <Input
              id="event-location"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
            />
          </div>
          {categoryOptions.length > 0 ? (
            <div>
              <Label htmlFor="event-category">Categoria</Label>
              <select
                id="event-category"
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {categoryOptions.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
          <div className="flex items-center justify-between">
            <Label htmlFor="event-free">Download gratuito</Label>
            <Switch id="event-free" checked={allowFree} onCheckedChange={setAllowFree} />
          </div>
          {!allowFree ? (
            <div>
              <Label htmlFor="event-price">Preço por foto (R$)</Label>
              <Input
                id="event-price"
                inputMode="decimal"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
              />
            </div>
          ) : null}
          <div className="flex items-center justify-between">
            <Label htmlFor="event-enroll">Aceitar inscrições de fotógrafos</Label>
            <Switch
              id="event-enroll"
              checked={acceptsEnrollments}
              onCheckedChange={setAcceptsEnrollments}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button onClick={handleSubmit} disabled={submitting}>
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Criar evento"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
