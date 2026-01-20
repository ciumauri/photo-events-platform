"use client"

import { useState, useMemo, useEffect } from "react"
import Link from "next/link"
import Image from "next/image"
import { Header } from "@/components/header"
import { PhotoCard } from "@/components/photo-card"
import { PhotoModal } from "@/components/photo-modal"
import { CartSidebar } from "@/components/cart-sidebar"
import { FacialSearch } from "@/components/facial-search"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import {
  ChevronLeft,
  Calendar,
  MapPin,
  ImageIcon,
  ShoppingCart,
  ChevronDown,
  User,
} from "lucide-react"
import { fetchEventById, fetchPhotosByEventId } from "@/lib/api"
import { mockPhotos } from "@/lib/mock-data" // TODO: Remover quando endpoint de fotos estiver pronto
import type { Photo, CartItem, Event } from "@/lib/types"
import { Loader2 } from "lucide-react"

export default function EventPageClient({ id }: { id: string }) {
  const [event, setEvent] = useState<Event | null>(null)
  const [eventPhotos, setEventPhotos] = useState<Photo[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [selectedPhotos, setSelectedPhotos] = useState<Set<string>>(new Set())
  const [viewingPhoto, setViewingPhoto] = useState<Photo | null>(null)
  const [cartOpen, setCartOpen] = useState(false)
  const [cart, setCart] = useState<CartItem[]>([])
  const [facialSearchOpen, setFacialSearchOpen] = useState(false)
  const [isSearching, setIsSearching] = useState(false)
  const [searchProgress, setSearchProgress] = useState(0)
  const [facialResults, setFacialResults] = useState<string[]>([])
  const [formattedDate, setFormattedDate] = useState<string>("")

  useEffect(() => {
    async function loadEventData() {
      try {
        setIsLoading(true)
        setError(null)
        
        // Buscar evento
        const eventData = await fetchEventById(id)
        if (!eventData) {
          setError("Evento não encontrado")
          setIsLoading(false)
          return
        }
        setEvent(eventData)

        // Buscar fotos (TODO: Implementar endpoint no backend)
        // Por enquanto, usar dados mockados como fallback
        try {
          const photos = await fetchPhotosByEventId(id)
          setEventPhotos(photos.length > 0 ? photos : mockPhotos.filter((p) => p.eventId === id))
        } catch (photoError) {
          console.warn("Error loading photos, using mock data:", photoError)
          setEventPhotos(mockPhotos.filter((p) => p.eventId === id))
        }
      } catch (err) {
        console.error("Error loading event:", err)
        setError("Erro ao carregar evento. Tente novamente mais tarde.")
      } finally {
        setIsLoading(false)
      }
    }

    loadEventData()
  }, [id])

  useEffect(() => {
    if (event) {
      const date = new Date(event.date)
      const formatted = new Intl.DateTimeFormat("pt-BR", {
        weekday: "long",
        day: "2-digit",
        month: "long",
        year: "numeric",
      }).format(date)
      setFormattedDate(formatted)
    }
  }, [event?.date])

  const togglePhotoSelection = (photo: Photo) => {
    const newSelection = new Set(selectedPhotos)
    if (newSelection.has(photo.id)) {
      newSelection.delete(photo.id)
    } else {
      newSelection.add(photo.id)
    }
    setSelectedPhotos(newSelection)
  }

  const addToCart = (photo: Photo) => {
    if (!event) return
    if (cart.find((item) => item.photo.id === photo.id)) return
    setCart([...cart, { photo, event }])
    setSelectedPhotos(new Set())
  }

  const addSelectedToCart = () => {
    if (!event) return
    const newItems = eventPhotos
      .filter((p) => selectedPhotos.has(p.id) && !p.isPurchased)
      .filter((p) => !cart.find((item) => item.photo.id === p.id))
      .map((photo) => ({ photo, event }))
    setCart([...cart, ...newItems])
    setSelectedPhotos(new Set())
  }

  const removeFromCart = (photoId: string) => {
    setCart(cart.filter((item) => item.photo.id !== photoId))
  }

  const currentPhotoIndex = useMemo(() => {
    if (!viewingPhoto) return -1
    return eventPhotos.findIndex((p) => p.id === viewingPhoto.id)
  }, [viewingPhoto, eventPhotos])

  const handlePreviousPhoto = () => {
    if (currentPhotoIndex > 0) {
      setViewingPhoto(eventPhotos[currentPhotoIndex - 1])
    }
  }

  const handleNextPhoto = () => {
    if (currentPhotoIndex < eventPhotos.length - 1) {
      setViewingPhoto(eventPhotos[currentPhotoIndex + 1])
    }
  }

  const handleFacialSearch = async (file: File) => {
    setIsSearching(true)
    setSearchProgress(0)

    for (let i = 0; i <= 100; i += 10) {
      await new Promise((resolve) => setTimeout(resolve, 200))
      setSearchProgress(i)
    }

    const results = eventPhotos
      .filter(() => Math.random() > 0.6)
      .map((p) => p.id)
    setFacialResults(results)
    setIsSearching(false)
  }

  const displayPhotos = useMemo(() => {
    if (facialResults.length > 0) {
      return eventPhotos.filter((p) => facialResults.includes(p.id))
    }
    return eventPhotos
  }, [eventPhotos, facialResults])

  if (isLoading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-accent" />
        <p className="mt-4 text-muted-foreground">Carregando evento...</p>
      </div>
    )
  }

  if (error || !event) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-background">
        <h1 className="text-2xl font-bold">Evento não encontrado</h1>
        <p className="mt-2 text-muted-foreground">{error || "O evento solicitado não existe."}</p>
        <Link href="/">
          <Button className="mt-4">Voltar para Home</Button>
        </Link>
      </div>
    )
  }

  const cartTotal = cart.reduce((sum, item) => sum + item.photo.price, 0)

  return (
    <div className="min-h-screen bg-background">
      <Header isLoggedIn userName="Maria Silva" isPhotographer />

      <div className="relative h-64 sm:h-80">
        <Image
          src={event.coverImage || "/placeholder.svg"}
          alt={event.name}
          fill
          className="object-cover"
          priority
        />
        <div className="absolute inset-0 bg-gradient-to-t from-background via-background/60 to-transparent" />
        <div className="absolute bottom-0 left-0 right-0 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-7xl">
            <Link
              href="/"
              className="mb-4 inline-flex items-center text-sm text-muted-foreground hover:text-foreground"
            >
              <ChevronLeft className="mr-1 h-4 w-4" />
              Voltar para eventos
            </Link>
            <h1 className="text-2xl font-bold sm:text-3xl lg:text-4xl">{event.name}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
              <span className="flex items-center gap-1">
                <Calendar className="h-4 w-4" />
                {formattedDate}
              </span>
              <span className="flex items-center gap-1">
                <MapPin className="h-4 w-4" />
                {event.location}
              </span>
              <span className="flex items-center gap-1">
                <User className="h-4 w-4" />
                {event.photographerName}
              </span>
            </div>
          </div>
        </div>
      </div>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <Collapsible open={facialSearchOpen} onOpenChange={setFacialSearchOpen} className="mb-6">
          <CollapsibleTrigger asChild>
            <Button variant="outline" className="w-full justify-between bg-transparent">
              <span className="flex items-center gap-2">
                <ImageIcon className="h-4 w-4" />
                Encontre-se nas fotos com reconhecimento facial
              </span>
              <ChevronDown
                className={`h-4 w-4 transition-transform ${facialSearchOpen ? "rotate-180" : ""}`}
              />
            </Button>
          </CollapsibleTrigger>
          <CollapsibleContent className="mt-4">
            <FacialSearch
              onSearch={handleFacialSearch}
              isSearching={isSearching}
              searchProgress={searchProgress}
            />
          </CollapsibleContent>
        </Collapsible>

        {facialResults.length > 0 && (
          <div className="mb-4 flex items-center justify-between rounded-lg bg-accent/10 p-4">
            <div>
              <p className="font-medium text-accent">
                {displayPhotos.length} foto{displayPhotos.length !== 1 ? "s" : ""} encontrada
                {displayPhotos.length !== 1 ? "s" : ""} com seu rosto
              </p>
              <p className="text-sm text-muted-foreground">
                Baseado no reconhecimento facial da sua selfie
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setFacialResults([])
                setFacialSearchOpen(false)
              }}
            >
              Ver todas as fotos
            </Button>
          </div>
        )}

        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Badge variant="secondary" className="text-sm">
              <ImageIcon className="mr-1 h-3 w-3" />
              {displayPhotos.length} fotos
            </Badge>
            <Badge variant="secondary" className="text-sm">
              R$ {event.pricePerPhoto.toFixed(2)}/foto
            </Badge>
          </div>
          <div className="flex items-center gap-2">
            {selectedPhotos.size > 0 && (
              <Button onClick={addSelectedToCart}>
                <ShoppingCart className="mr-2 h-4 w-4" />
                Adicionar {selectedPhotos.size} ao carrinho
              </Button>
            )}
            <Button variant="outline" className="relative bg-transparent" onClick={() => setCartOpen(true)}>
              <ShoppingCart className="mr-2 h-4 w-4" />
              Carrinho
              {cart.length > 0 && (
                <span className="absolute -right-2 -top-2 flex h-5 w-5 items-center justify-center rounded-full bg-accent text-xs font-medium text-accent-foreground">
                  {cart.length}
                </span>
              )}
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {displayPhotos.map((photo) => (
            <PhotoCard
              key={photo.id}
              photo={photo}
              isSelected={selectedPhotos.has(photo.id)}
              onSelect={togglePhotoSelection}
              onView={setViewingPhoto}
            />
          ))}
        </div>

        {displayPhotos.length === 0 && (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <ImageIcon className="h-12 w-12 text-muted-foreground" />
            <h3 className="mt-4 font-medium">Nenhuma foto encontrada</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Nao encontramos fotos com seu rosto neste evento
            </p>
          </div>
        )}
      </main>

      <PhotoModal
        photo={viewingPhoto}
        isOpen={!!viewingPhoto}
        onClose={() => setViewingPhoto(null)}
        onAddToCart={addToCart}
        onPrevious={handlePreviousPhoto}
        onNext={handleNextPhoto}
        hasPrevious={currentPhotoIndex > 0}
        hasNext={currentPhotoIndex < eventPhotos.length - 1}
      />

      <CartSidebar
        isOpen={cartOpen}
        onClose={() => setCartOpen(false)}
        items={cart}
        onRemoveItem={removeFromCart}
        onCheckout={() => {
          setCartOpen(false)
          window.location.href = `/pagamento?items=${cart.map((i) => i.photo.id).join(",")}&event=${event.id}`
        }}
      />

      {cart.length > 0 && (
        <div className="fixed bottom-4 left-4 right-4 z-40 sm:hidden">
          <Button className="w-full shadow-lg" size="lg" onClick={() => setCartOpen(true)}>
            <ShoppingCart className="mr-2 h-4 w-4" />
            Ver Carrinho ({cart.length}) - R$ {cartTotal.toFixed(2)}
          </Button>
        </div>
      )}
    </div>
  )
}
