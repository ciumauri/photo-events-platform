"use client"

import { useState, useMemo, useEffect } from "react"
import { Header } from "@/components/header"
import { ProtectedRoute } from "@/components/protected-route"
import { PhotoCard } from "@/components/photo-card"
import { PhotoModal } from "@/components/photo-modal"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Search, Download, ImageIcon, Calendar, Filter } from "lucide-react"
import { fetchEvents, fetchPhotosByEventId } from "@/lib/api"
import type { Photo, Event } from "@/lib/types"
import { useSearchParams } from "next/navigation"
import { Suspense } from "react"
import Loading from "./loading"

export default function MyPhotosPage() {
  const searchParams = useSearchParams()
  const [searchQuery, setSearchQuery] = useState("")
  const [selectedEvent, setSelectedEvent] = useState<string>("all")
  const [viewingPhoto, setViewingPhoto] = useState<Photo | null>(null)
  const [purchasedPhotos, setPurchasedPhotos] = useState<{ photo: Photo; event: Event }[]>([])
  const [events, setEvents] = useState<Event[]>([])
  const [isLoading, setIsLoading] = useState(true)

  // Carregar fotos compradas (TODO: Implementar endpoint no backend)
  useEffect(() => {
    async function loadPurchasedPhotos() {
      try {
        setIsLoading(true)
        // Por enquanto, não há endpoint para fotos compradas
        // TODO: Implementar endpoint /api/photos/purchased
        setPurchasedPhotos([])
        setEvents([])
      } catch (error) {
        console.error("Error loading purchased photos:", error)
      } finally {
        setIsLoading(false)
      }
    }
    loadPurchasedPhotos()
  }, [])

  // Filter photos
  const filteredPhotos = useMemo(() => {
    return purchasedPhotos.filter((item) => {
      const matchesSearch = item.event.name.toLowerCase().includes(searchQuery.toLowerCase())
      const matchesEvent = selectedEvent === "all" || item.event.id === selectedEvent
      return matchesSearch && matchesEvent
    })
  }, [purchasedPhotos, searchQuery, selectedEvent])

  // Group photos by event
  const photosByEvent = useMemo(() => {
    const grouped: Record<string, { event: Event; photos: Photo[] }> = {}
    filteredPhotos.forEach((item) => {
      if (!grouped[item.event.id]) {
        grouped[item.event.id] = { event: item.event, photos: [] }
      }
      grouped[item.event.id].photos.push(item.photo)
    })
    return Object.values(grouped)
  }, [filteredPhotos])

  const currentPhotoIndex = useMemo(() => {
    if (!viewingPhoto) return -1
    const allPhotos = filteredPhotos.map((p) => p.photo)
    return allPhotos.findIndex((p) => p.id === viewingPhoto.id)
  }, [viewingPhoto, filteredPhotos])

  const handlePreviousPhoto = () => {
    const allPhotos = filteredPhotos.map((p) => p.photo)
    if (currentPhotoIndex > 0) {
      setViewingPhoto(allPhotos[currentPhotoIndex - 1])
    }
  }

  const handleNextPhoto = () => {
    const allPhotos = filteredPhotos.map((p) => p.photo)
    if (currentPhotoIndex < allPhotos.length - 1) {
      setViewingPhoto(allPhotos[currentPhotoIndex + 1])
    }
  }

  return (
    <ProtectedRoute>
      <div className="flex flex-col min-h-screen bg-background">
        <Header />

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Page Header */}
        <div className="mb-8">
          <h1 className="text-2xl font-bold sm:text-3xl">Minhas Fotos</h1>
          <p className="mt-1 text-muted-foreground">
            Todas as suas fotos compradas em um so lugar
          </p>
        </div>

        {/* Stats */}
        <div className="mb-8 grid gap-4 sm:grid-cols-3">
          <Card className="border-border bg-card">
            <CardContent className="flex items-center gap-4 p-4">
              <div className="rounded-lg bg-accent/10 p-3">
                <ImageIcon className="h-5 w-5 text-accent" />
              </div>
              <div>
                <p className="text-2xl font-bold">{purchasedPhotos.length}</p>
                <p className="text-sm text-muted-foreground">Fotos compradas</p>
              </div>
            </CardContent>
          </Card>
          <Card className="border-border bg-card">
            <CardContent className="flex items-center gap-4 p-4">
              <div className="rounded-lg bg-accent/10 p-3">
                <Calendar className="h-5 w-5 text-accent" />
              </div>
              <div>
                <p className="text-2xl font-bold">{events.length}</p>
                <p className="text-sm text-muted-foreground">Eventos</p>
              </div>
            </CardContent>
          </Card>
          <Card className="border-border bg-card">
            <CardContent className="flex items-center gap-4 p-4">
              <div className="rounded-lg bg-accent/10 p-3">
                <Download className="h-5 w-5 text-accent" />
              </div>
              <div>
                <Button size="sm" variant="outline">
                  Baixar Todas
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Filters */}
        <div className="mb-6 flex flex-col gap-4 sm:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Buscar por evento..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="bg-secondary pl-10"
            />
          </div>
          <Select value={selectedEvent} onValueChange={(value) => setSelectedEvent(value as string)}>
            <SelectTrigger className="w-full bg-secondary sm:w-64">
              <Filter className="mr-2 h-4 w-4" />
              <SelectValue placeholder="Filtrar por evento" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os eventos</SelectItem>
              {events.map((event) => (
                <SelectItem key={event.id} value={event.id}>
                  {event.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Photos by Event */}
        {purchasedPhotos.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <div className="rounded-full bg-secondary p-4">
              <ImageIcon className="h-8 w-8 text-muted-foreground" />
            </div>
            <h3 className="mt-4 font-medium">Nenhuma foto comprada ainda</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Explore os eventos e compre suas primeiras fotos
            </p>
            <Button className="mt-4" asChild>
              <a href="/">Ver Eventos</a>
            </Button>
          </div>
        ) : filteredPhotos.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <div className="rounded-full bg-secondary p-4">
              <Search className="h-8 w-8 text-muted-foreground" />
            </div>
            <h3 className="mt-4 font-medium">Nenhuma foto encontrada</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Tente ajustar sua busca ou filtros
            </p>
            <Button
              variant="outline"
              className="mt-4 bg-transparent"
              onClick={() => {
                setSearchQuery("")
                setSelectedEvent("all")
              }}
            >
              Limpar filtros
            </Button>
          </div>
        ) : (
          <div className="space-y-8">
            {photosByEvent.map(({ event, photos }) => (
              <div key={event.id}>
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <h2 className="text-lg font-semibold">{event.name}</h2>
                    <p className="text-sm text-muted-foreground">
                      {new Date(event.date).toLocaleDateString("pt-BR", {
                        day: "2-digit",
                        month: "long",
                        year: "numeric",
                      })}{" "}
                      - {event.location}
                    </p>
                  </div>
                  <Badge variant="secondary">
                    {photos.length} foto{photos.length !== 1 ? "s" : ""}
                  </Badge>
                </div>
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
                  {photos.map((photo) => (
                    <PhotoCard
                      key={photo.id}
                      photo={photo}
                      onView={setViewingPhoto}
                      isPurchasedView
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* Photo Modal */}
      <Suspense fallback={<Loading />}>
        <PhotoModal
          photo={viewingPhoto}
          isOpen={!!viewingPhoto}
          onClose={() => setViewingPhoto(null)}
          onPrevious={handlePreviousPhoto}
          onNext={handleNextPhoto}
          hasPrevious={currentPhotoIndex > 0}
          hasNext={currentPhotoIndex < filteredPhotos.length - 1}
          isPurchasedView
        />
      </Suspense>
      </div>
    </ProtectedRoute>
  )
}
