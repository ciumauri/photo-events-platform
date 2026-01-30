"use client"

import { useState, useEffect, useCallback } from "react"
import Link from "next/link"
import Image from "next/image"
import { toast } from "@/lib/utils/toast"
import { Header } from "@/components/header"
import { ProtectedRoute } from "@/components/protected-route"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Calendar, Plus, ArrowUpRight, LayoutDashboard, Loader2, Pencil, Upload } from "lucide-react"
import { fetchEvents, createEvent, updateEvent } from "@/lib/api"
import type { Event } from "@/lib/types"
import { useAuth } from "@/lib/contexts/auth-context"
import { EVENT_CATEGORIES } from "@/lib/event-categories"
import { PhotoUpload } from "@/components/photo-upload"

export default function MeusEventosPage() {
  const { user } = useAuth()
  const [events, setEvents] = useState<Event[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isCreateEventOpen, setIsCreateEventOpen] = useState(false)
  const [isCreatingEvent, setIsCreatingEvent] = useState(false)
  const [createEventError, setCreateEventError] = useState<string | null>(null)
  const [editingEvent, setEditingEvent] = useState<Event | null>(null)
  const [isUpdatingEvent, setIsUpdatingEvent] = useState(false)
  const [updateEventError, setUpdateEventError] = useState<string | null>(null)
  const [uploadEventId, setUploadEventId] = useState<string | null>(null)

  const [eventName, setEventName] = useState("")
  const [eventDate, setEventDate] = useState("")
  const [eventLocation, setEventLocation] = useState("")
  const [eventCoverImage, setEventCoverImage] = useState("")
  const [eventCategory, setEventCategory] = useState<string>("outros")
  const [eventPricePerPhoto, setEventPricePerPhoto] = useState("")
  const [eventAllowFreeDownload, setEventAllowFreeDownload] = useState(false)
  const [eventAllowProgressiveDiscount, setEventAllowProgressiveDiscount] = useState(false)

  const loadEvents = useCallback(async () => {
    try {
      setIsLoading(true)
      const data = await fetchEvents()
      setEvents(data)
    } catch (err) {
      console.error("Error loading events:", err)
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    loadEvents()
  }, [loadEvents])

  const myEvents =
    user?.role === "PHOTOGRAPHER" ? events.filter((e) => e.photographerId === user.id) : []

  const resetForm = () => {
    setEventName("")
    setEventDate("")
    setEventLocation("")
    setEventCoverImage("")
    setEventCategory("outros")
    setEventPricePerPhoto("")
    setEventAllowFreeDownload(false)
    setEventAllowProgressiveDiscount(false)
    setCreateEventError(null)
    setUpdateEventError(null)
  }

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsCreatingEvent(true)
    setCreateEventError(null)
    try {
      const newEvent = await createEvent({
        name: eventName,
        date: new Date(eventDate).toISOString(),
        location: eventLocation || undefined,
        cover_image: eventCoverImage || undefined,
        category: eventCategory,
        price_per_photo: eventPricePerPhoto ? parseFloat(eventPricePerPhoto) : undefined,
        allow_free_download: eventAllowFreeDownload,
        allow_progressive_discount: eventAllowProgressiveDiscount,
        status: "PUBLISHED",
      })
      setEvents((prev) => [...prev, newEvent])
      toast.success("Evento criado com sucesso!", {
        description: `${newEvent.name} foi adicionado à sua lista.`,
      })
      resetForm()
      setIsCreateEventOpen(false)
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Erro ao criar evento"
      setCreateEventError(msg)
      toast.error("Erro ao criar evento", { description: msg })
    } finally {
      setIsCreatingEvent(false)
    }
  }

  const handleEditEvent = (event: Event) => {
    setEditingEvent(event)
    setEventName(event.name)
    setEventDate(new Date(event.date).toISOString().split("T")[0])
    setEventLocation(event.location || "")
    setEventCoverImage(event.coverImage || "")
    setEventCategory(event.category)
    setEventPricePerPhoto(event.pricePerPhoto.toString())
    setEventAllowFreeDownload(event.allowFreeDownload ?? false)
    setEventAllowProgressiveDiscount(event.allowProgressiveDiscount ?? false)
    setUpdateEventError(null)
  }

  const handleUpdateEvent = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingEvent) return
    setIsUpdatingEvent(true)
    setUpdateEventError(null)
    try {
      const updatedEvent = await updateEvent(editingEvent.id, {
        name: eventName,
        date: new Date(eventDate).toISOString(),
        location: eventLocation || undefined,
        cover_image: eventCoverImage || undefined,
        category: eventCategory,
        price_per_photo: eventPricePerPhoto ? parseFloat(eventPricePerPhoto) : undefined,
        allow_free_download: eventAllowFreeDownload,
        allow_progressive_discount: eventAllowProgressiveDiscount,
      })
      setEvents((prev) => prev.map((ev) => (ev.id === updatedEvent.id ? updatedEvent : ev)))
      toast.success("Evento atualizado!", {
        description: `As alterações em ${updatedEvent.name} foram salvas.`,
      })
      setEditingEvent(null)
      resetForm()
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Erro ao atualizar evento"
      setUpdateEventError(msg)
      toast.error("Erro ao atualizar evento", { description: msg })
    } finally {
      setIsUpdatingEvent(false)
    }
  }

  return (
    <ProtectedRoute allowedRoles={["PHOTOGRAPHER"]}>
      <div className="flex min-h-screen flex-col bg-background">
        <Header />

        <main className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="flex items-center gap-2 text-2xl font-bold sm:text-3xl">
                <Calendar className="h-8 w-8 text-accent" />
                Meus eventos
              </h1>
              <p className="mt-1 text-muted-foreground">
                Sua página. Crie, edite e envie fotos dos seus eventos.
              </p>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" asChild>
                <Link href="/dashboard">
                  <LayoutDashboard className="mr-2 h-4 w-4" />
                  Dashboard
                </Link>
              </Button>
              <Button size="sm" onClick={() => { resetForm(); setIsCreateEventOpen(true) }}>
                <Plus className="mr-2 h-4 w-4" />
                Novo evento
              </Button>
            </div>
          </div>

          {isLoading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : myEvents.length === 0 ? (
            <Card className="border-border bg-card">
              <CardContent className="flex flex-col items-center justify-center py-16 text-center">
                <Calendar className="h-12 w-12 text-muted-foreground" />
                <h2 className="mt-4 text-lg font-semibold">Nenhum evento ainda</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Crie seu primeiro evento para começar.
                </p>
                <Button className="mt-6" onClick={() => { resetForm(); setIsCreateEventOpen(true) }}>
                  <Plus className="mr-2 h-4 w-4" />
                  Criar primeiro evento
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {myEvents.map((event) => (
                <Card key={event.id} className="border-border bg-card">
                  <div className="relative aspect-video overflow-hidden rounded-t-lg">
                    <Image
                      src={event.coverImage || "/placeholder.svg"}
                      alt={event.name}
                      fill
                      className="object-cover"
                      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                    />
                    <div className="absolute inset-0 bg-linear-to-t from-background/80 to-transparent" />
                    <Badge className="absolute right-2 top-2 bg-accent text-accent-foreground">
                      {event.totalPhotos} fotos
                    </Badge>
                  </div>
                  <CardContent className="p-4">
                    <h3 className="font-semibold line-clamp-1">{event.name}</h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {new Date(event.date).toLocaleDateString("pt-BR")} — {event.location}
                    </p>
                    <div className="mt-4 flex gap-2">
                      <Button variant="outline" size="sm" className="flex-1" asChild>
                        <Link href={`/evento/${event.id}`}>
                          <ArrowUpRight className="mr-1 h-4 w-4" />
                          Ver
                        </Link>
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleEditEvent(event)}
                      >
                        <Pencil className="mr-1 h-4 w-4" />
                        Editar
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setUploadEventId(event.id)}
                      >
                        <Upload className="mr-1 h-4 w-4" />
                        Enviar
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </main>
      </div>

      {/* Criar evento */}
      <Dialog open={isCreateEventOpen} onOpenChange={setIsCreateEventOpen}>
        <DialogContent className="border-border bg-card w-[95vw] max-w-2xl max-h-[90dvh] overflow-y-auto p-4 sm:p-6 rounded-lg">
          <DialogHeader>
            <DialogTitle>Criar novo evento</DialogTitle>
            <DialogDescription>Preencha os dados do novo evento.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateEvent} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="eventName">Nome do evento *</Label>
              <Input
                id="eventName"
                value={eventName}
                onChange={(e) => setEventName(e.target.value)}
                placeholder="Ex: Casamento João e Maria"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="eventDate">Data do evento *</Label>
              <Input
                id="eventDate"
                type="datetime-local"
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="eventLocation">Localização</Label>
              <Input
                id="eventLocation"
                value={eventLocation}
                onChange={(e) => setEventLocation(e.target.value)}
                placeholder="Ex: São Paulo, SP"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="eventCoverImage">URL da imagem de capa</Label>
              <Input
                id="eventCoverImage"
                value={eventCoverImage}
                onChange={(e) => setEventCoverImage(e.target.value)}
                placeholder="https://..."
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Categoria</Label>
                <Select value={eventCategory} onValueChange={(v) => setEventCategory(String(v ?? ""))}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {EVENT_CATEGORIES.map((c) => (
                      <SelectItem key={c.value} value={c.value}>
                        {c.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="eventPricePerPhoto">Preço por foto (R$)</Label>
                <Input
                  id="eventPricePerPhoto"
                  type="number"
                  step="0.01"
                  min="0"
                  value={eventPricePerPhoto}
                  onChange={(e) => setEventPricePerPhoto(e.target.value)}
                  placeholder="0.00"
                />
              </div>
            </div>
            <div className="flex items-center justify-between gap-4">
              <Label className="text-sm text-muted-foreground">Download gratuito</Label>
              <Switch
                checked={eventAllowFreeDownload}
                onCheckedChange={setEventAllowFreeDownload}
              />
            </div>
            <div className="flex items-center justify-between gap-4">
              <Label className="text-sm text-muted-foreground">Desconto progressivo (≥2 fotos 5%, ≥5 10%, ≥10 20%)</Label>
              <Switch
                checked={eventAllowProgressiveDiscount}
                onCheckedChange={setEventAllowProgressiveDiscount}
              />
            </div>
            {createEventError && (
              <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
                {createEventError}
              </div>
            )}
            <DialogFooter className="flex-col-reverse gap-2 sm:flex-row sm:gap-0">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsCreateEventOpen(false)}
                disabled={isCreatingEvent}
                className="w-full sm:w-auto"
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={isCreatingEvent} className="w-full sm:w-auto">
                {isCreatingEvent ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Criando...
                  </>
                ) : (
                  "Criar evento"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Editar evento */}
      <Dialog open={!!editingEvent} onOpenChange={(open) => !open && setEditingEvent(null)}>
        <DialogContent className="border-border bg-card w-[95vw] max-w-2xl max-h-[90dvh] overflow-y-auto p-4 sm:p-6 rounded-lg">
          <DialogHeader>
            <DialogTitle>Editar evento</DialogTitle>
            <DialogDescription>Atualize as informações do evento.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleUpdateEvent} className="space-y-4 py-2">
            {updateEventError && (
              <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
                {updateEventError}
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="edit-name">Nome *</Label>
              <Input
                id="edit-name"
                value={eventName}
                onChange={(e) => setEventName(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-date">Data *</Label>
              <Input
                id="edit-date"
                type="date"
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-location">Localização</Label>
              <Input
                id="edit-location"
                value={eventLocation}
                onChange={(e) => setEventLocation(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-cover_image">URL da imagem de capa</Label>
              <Input
                id="edit-cover_image"
                value={eventCoverImage}
                onChange={(e) => setEventCoverImage(e.target.value)}
                placeholder="https://..."
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Categoria</Label>
                <Select value={eventCategory} onValueChange={(v) => setEventCategory(String(v ?? ""))}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {EVENT_CATEGORIES.map((c) => (
                      <SelectItem key={c.value} value={c.value}>
                        {c.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-price">Preço por foto (R$)</Label>
                <Input
                  id="edit-price"
                  type="number"
                  step="0.01"
                  value={eventPricePerPhoto}
                  onChange={(e) => setEventPricePerPhoto(e.target.value)}
                />
              </div>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <Label className="text-sm text-muted-foreground">Download gratuito</Label>
              <Switch
                checked={eventAllowFreeDownload}
                onCheckedChange={setEventAllowFreeDownload}
              />
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <Label className="text-sm text-muted-foreground">Desconto progressivo</Label>
              <Switch
                checked={eventAllowProgressiveDiscount}
                onCheckedChange={setEventAllowProgressiveDiscount}
              />
            </div>
            <DialogFooter className="flex-col-reverse gap-2 sm:flex-row sm:gap-0">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingEvent(null)}
                disabled={isUpdatingEvent}
                className="w-full sm:w-auto"
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={isUpdatingEvent} className="w-full sm:w-auto">
                {isUpdatingEvent ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Salvando...
                  </>
                ) : (
                  "Salvar"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Enviar fotos */}
      <Dialog open={!!uploadEventId} onOpenChange={(open) => !open && setUploadEventId(null)}>
        <DialogContent className="border-border bg-card w-[95vw] max-w-2xl max-h-[90dvh] overflow-y-auto p-4 sm:p-6 rounded-lg">
          <DialogHeader>
            <DialogTitle>Enviar fotos</DialogTitle>
            <DialogDescription>Selecione as fotos para enviar ao evento.</DialogDescription>
          </DialogHeader>
          {uploadEventId && (
            <PhotoUpload
              eventId={uploadEventId}
              onUploadSuccess={async () => {
                setUploadEventId(null)
                await loadEvents()
              }}
            />
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setUploadEventId(null)}>
              Fechar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </ProtectedRoute>
  )
}
