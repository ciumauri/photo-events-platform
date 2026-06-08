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
import { createEventAlbum, type EventAlbumCreatePayload } from "@/lib/api/events"
import { fetchAlbumCategoryOptions, type AlbumCategoryOption } from "@/lib/album-categories"
import { toast } from "@/lib/utils/toast"

interface EventAlbumFormDialogProps {
  eventId: string
  eventName: string
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess?: () => void
}

export function EventAlbumFormDialog({
  eventId,
  eventName,
  open,
  onOpenChange,
  onSuccess,
}: EventAlbumFormDialogProps) {
  const [name, setName] = useState("")
  const [date, setDate] = useState("")
  const [location, setLocation] = useState("")
  const [category, setCategory] = useState("")
  const [price, setPrice] = useState("")
  const [allowFree, setAllowFree] = useState(false)
  const [allowProgressiveDiscount, setAllowProgressiveDiscount] = useState(false)
  const [visibleInPublicList, setVisibleInPublicList] = useState(false)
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
          setError("Não foi possível carregar as categorias.")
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
    if (!open || !categoryOptions.length) return
    setCategory((prev) => (prev.trim() ? prev : categoryOptions[0].value))
  }, [open, categoryOptions])

  useEffect(() => {
    if (!open) {
      setName("")
      setDate("")
      setLocation("")
      setCategory("")
      setPrice("")
      setAllowFree(false)
      setAllowProgressiveDiscount(false)
      setVisibleInPublicList(false)
      setError(null)
    }
  }, [open])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (!name.trim() || !date) {
      setError("Preencha nome e data do álbum.")
      return
    }
    if (!category.trim() || !categoryOptions.length) {
      setError("Selecione a categoria do álbum.")
      return
    }

    let pricePerPhoto: number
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
      const payload: EventAlbumCreatePayload = {
        name: name.trim(),
        date: new Date(`${date}T12:00:00`).toISOString(),
        location: location.trim() || undefined,
        category_slug: category,
        price_per_photo: pricePerPhoto,
        allow_free_download: allowFree,
        allow_progressive_discount: allowProgressiveDiscount,
        visible_in_public_list: visibleInPublicList,
        allows_subalbums: true,
        status: "DRAFT",
      }
      await createEventAlbum(eventId, payload)
      toast.success("Álbum criado", { description: `${name} — agora crie pastas (ex.: dia 1).` })
      onOpenChange(false)
      onSuccess?.()
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Erro ao criar álbum"
      setError(msg)
      toast.error("Não foi possível criar o álbum", { description: msg })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Novo álbum em {eventName}</DialogTitle>
          <DialogDescription>
            Álbum dentro do evento (ex.: São Gonçalo). Preço e categoria valem para as fotos deste
            álbum. Depois crie pastas (dia 1, dia 2…).
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          {error ? (
            <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">{error}</div>
          ) : null}
          <div>
            <Label htmlFor="album-name">Nome do álbum *</Label>
            <Input
              id="album-name"
              placeholder="São Gonçalo"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>
          <div>
            <Label htmlFor="album-date">Data *</Label>
            <Input
              id="album-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
            />
          </div>
          <div>
            <Label htmlFor="album-location">Local (opcional)</Label>
            <Input
              id="album-location"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Ex.: São Gonçalo, RJ"
            />
          </div>
          <div>
            <Label htmlFor="album-category">Categoria *</Label>
            <select
              id="album-category"
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              disabled={categoriesLoading || categoryOptions.length === 0}
              required
            >
              {categoriesLoading && categoryOptions.length === 0 ? (
                <option value="">Carregando…</option>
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
            <Label htmlFor="album-free" className="cursor-pointer text-sm">
              Download gratuito
            </Label>
            <Switch id="album-free" checked={allowFree} onCheckedChange={setAllowFree} />
          </div>
          {!allowFree ? (
            <div>
              <Label htmlFor="album-price">Preço por foto (R$) *</Label>
              <Input
                id="album-price"
                type="number"
                step="0.01"
                min={1}
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="10.00"
                required
              />
            </div>
          ) : null}
          <div className="flex items-center justify-between gap-3 rounded-lg border p-3">
            <Label htmlFor="album-discount" className="cursor-pointer text-sm">
              Desconto progressivo
            </Label>
            <Switch
              id="album-discount"
              checked={allowProgressiveDiscount}
              onCheckedChange={setAllowProgressiveDiscount}
            />
          </div>
          <div className="flex items-center justify-between gap-3 rounded-lg border p-3">
            <Label htmlFor="album-public" className="cursor-pointer text-sm">
              Exibir na listagem pública
            </Label>
            <Switch
              id="album-public"
              checked={visibleInPublicList}
              onCheckedChange={setVisibleInPublicList}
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
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Criar álbum"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
