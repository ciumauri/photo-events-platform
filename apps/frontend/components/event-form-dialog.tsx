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
import { fetchAlbumCategoryOptions, type AlbumCategoryOption } from "@/lib/album-categories"
import { toast } from "@/lib/utils/toast"

interface EventFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess?: (event: Event) => void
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
  const [error, setError] = useState<string | null>(null)
  const [categoryOptions, setCategoryOptions] = useState<AlbumCategoryOption[]>([])
  const [categoriesLoading, setCategoriesLoading] = useState(false)

  useEffect(() => {
    if (!open) return
    let cancelled = false
    setCategoriesLoading(true)
    setError(null)
    fetchAlbumCategoryOptions()
      .then((opts) => {
        if (!cancelled) setCategoryOptions(opts)
      })
      .catch(() => {
        if (!cancelled) {
          setError("Não foi possível carregar as categorias. Tente fechar e abrir de novo.")
        }
      })
      .finally(() => {
        if (!cancelled) setCategoriesLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    if (!categoryOptions.length) return
    setCategory((prev) => (prev.trim() ? prev : categoryOptions[0].value))
  }, [open, categoryOptions])

  useEffect(() => {
    if (!open) {
      setName("")
      setStartDate("")
      setLocation("")
      setCategory("")
      setPrice("")
      setAllowFree(false)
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

    if (!category.trim() || categoryOptions.length === 0) {
      setError("Selecione uma categoria. Aguarde o carregamento ou recarregue o formulário.")
      return
    }

    let pricePerPhoto: number | undefined
    if (allowFree) {
      pricePerPhoto = 0
    } else {
      const raw = price.trim().replace(",", ".")
      const parsed = raw ? parseFloat(raw) : NaN
      if (!Number.isFinite(parsed) || parsed < 1) {
        setError("Informe o preço por foto (mínimo R$ 1,00) ou ative download gratuito.")
        return
      }
      pricePerPhoto = parsed
    }

    setSubmitting(true)
    try {
      const payload: EventCreatePayload = {
        name: name.trim(),
        start_date: new Date(`${startDate}T12:00:00`).toISOString(),
        location: location.trim() || undefined,
        category_slug: category,
        price_per_photo: pricePerPhoto,
        allow_free_download: allowFree,
        accepts_enrollments: acceptsEnrollments,
        status: "DRAFT",
      }
      const created = await createEvent(payload)
      toast.success("Evento criado", {
        description: `${created.name} — adicione álbuns e pastas em seguida.`,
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
            Ex.: São João 2026. Depois adicione álbuns (São Gonçalo, Niterói…) e pastas (dia 1, dia 2…).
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
            <Label htmlFor="event-location">Local (opcional)</Label>
            <Input
              id="event-location"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Ex.: São Gonçalo, RJ"
            />
          </div>
          <div>
            <Label htmlFor="event-category">Categoria *</Label>
            <select
              id="event-category"
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              disabled={categoriesLoading || categoryOptions.length === 0}
              required
            >
              {categoriesLoading && categoryOptions.length === 0 ? (
                <option value="">Carregando categorias…</option>
              ) : (
                categoryOptions.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))
              )}
            </select>
          </div>
          <div className="flex items-center justify-between gap-3 rounded-lg border p-3">
            <Label htmlFor="event-free" className="cursor-pointer text-sm">
              Download gratuito
            </Label>
            <Switch id="event-free" checked={allowFree} onCheckedChange={setAllowFree} />
          </div>
          {!allowFree ? (
            <div>
              <Label htmlFor="event-price">Preço por foto (R$) *</Label>
              <Input
                id="event-price"
                type="number"
                step="0.01"
                min={1}
                inputMode="decimal"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="10.00"
                required
              />
              <p className="mt-1 text-xs text-muted-foreground">Mínimo R$ 1,00 por foto.</p>
            </div>
          ) : null}
          <div className="flex items-center justify-between gap-3 rounded-lg border p-3">
            <Label htmlFor="event-enroll" className="cursor-pointer text-sm">
              Aceitar inscrições de fotógrafos
            </Label>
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
            <Button
              type="submit"
              disabled={submitting || categoriesLoading || categoryOptions.length === 0}
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Criar evento"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
