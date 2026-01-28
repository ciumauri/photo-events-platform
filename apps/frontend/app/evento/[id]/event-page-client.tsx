"use client"

import { useState, useMemo, useEffect } from "react"
import Link from "next/link"
import Image from "next/image"
import { Header } from "@/components/header"
import { PhotoCard } from "@/components/photo-card"
import { PhotoModal } from "@/components/photo-modal"
import { CartSidebar } from "@/components/cart-sidebar"
import { FacialSearch } from "@/components/facial-search"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { PhotoUpload } from "@/components/photo-upload"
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
  Share2,
  QrCode,
  Copy,
} from "lucide-react"
import { fetchEventById, fetchPhotosByEventId, deletePhoto } from "@/lib/api"
import { searchFacesInEvent } from "@/lib/api/facial-search"
import type { Photo, Event } from "@/lib/types"
import { useCart } from "@/lib/contexts/cart-context"
import { useAuth } from "@/lib/contexts/auth-context"
import { toast } from "@/lib/utils/toast"
import { Loader2 } from "lucide-react"

export default function EventPageClient({ id }: { id: string }) {
  const [event, setEvent] = useState<Event | null>(null)
  const [eventPhotos, setEventPhotos] = useState<Photo[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [viewingPhoto, setViewingPhoto] = useState<Photo | null>(null)
  const [facialSearchOpen, setFacialSearchOpen] = useState(false)
  
  // Usar contexto do carrinho
  const { cart, cartOpen, setCartOpen, addToCart, removeFromCart, isInCart, cartTotal, cartCount } = useCart()
  const { user } = useAuth()
  const [isSearching, setIsSearching] = useState(false)
  const [searchProgress, setSearchProgress] = useState(0)
  const [facialResults, setFacialResults] = useState<string[]>([])
  const [formattedDate, setFormattedDate] = useState<string>("")
  const [isDeleting, setIsDeleting] = useState<string | null>(null) // ID da foto sendo deletada
  const [photoToDelete, setPhotoToDelete] = useState<Photo | null>(null) // Foto a ser deletada
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [showShareQr, setShowShareQr] = useState(false)

  // Verificar se o usuário é o fotógrafo dono do evento
  const isOwner = user && event && (user.role === "PHOTOGRAPHER" || user.role === "ADMIN") && user.id === event.photographerId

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

        // Buscar fotos (após ter o evento para usar o preço)
        try {
          const photos = await fetchPhotosByEventId(id, eventData.pricePerPhoto)
          setEventPhotos(photos)
        } catch (photoError) {
          console.warn("Error loading photos:", photoError)
          setEventPhotos([])
        }
      } catch (err) {
        console.error("Error loading event:", err)
        const errorMessage = err instanceof Error ? err.message : "Erro ao carregar evento. Tente novamente mais tarde."
        setError(errorMessage)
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

  const handleAddToCart = (photo: Photo) => {
    if (!event) return
    addToCart(photo, event)
  }

  const handleRemoveFromCart = (photoId: string) => {
    removeFromCart(photoId)
  }

  const handleDeletePhoto = (photo: Photo) => {
    if (!isOwner) {
      toast.error("Sem permissão", {
        description: "Apenas o fotógrafo dono do evento pode deletar fotos.",
      })
      return
    }

    // Abrir dialog de confirmação
    setPhotoToDelete(photo)
    setDeleteDialogOpen(true)
  }

  const confirmDeletePhoto = async () => {
    if (!photoToDelete) return

    // Fechar dialog imediatamente
    setDeleteDialogOpen(false)
    const photoId = photoToDelete.id
    setPhotoToDelete(null)

    setIsDeleting(photoId)
    try {
      await deletePhoto(photoId)
      
      // Remover da lista local
      setEventPhotos((prev) => prev.filter((p) => p.id !== photoId))
      
      // Remover do carrinho se estiver
      if (isInCart(photoId)) {
        removeFromCart(photoId)
      }
      
      // Fechar modal se estiver visualizando a foto deletada
      if (viewingPhoto?.id === photoId) {
        setViewingPhoto(null)
      }

      toast.success("Foto deletada com sucesso", {
        description: "A foto foi removida do evento.",
      })
    } catch (error) {
      // Não logar erros esperados (como token expirado)
      const isExpectedError = error instanceof Error && 
        (error.message.toLowerCase().includes("sessão expirou") ||
         error.message.toLowerCase().includes("não tem permissão") ||
         error.message.toLowerCase().includes("não encontrada"))
      
      if (!isExpectedError) {
        console.error("Error deleting photo:", error)
      }
      
      // Mensagem de erro amigável
      let errorMessage = "Erro ao deletar foto. Tente novamente mais tarde."
      let errorDescription = "Ocorreu um erro inesperado."
      
      if (error instanceof Error) {
        errorMessage = error.message
        
        // Descrições específicas baseadas no tipo de erro
        if (error.message.includes("sessão expirou") || 
            error.message.includes("não autenticado")) {
          errorDescription = "Por favor, faça login novamente para continuar."
        } else if (error.message.includes("não tem permissão")) {
          errorDescription = "Apenas o fotógrafo dono do evento pode deletar fotos."
        } else if (error.message.includes("não encontrada")) {
          errorDescription = "A foto pode já ter sido deletada."
        } else if (error.message.includes("conexão") || 
                   error.message.includes("internet")) {
          errorDescription = "Verifique sua conexão com a internet."
        } else {
          errorDescription = error.message
        }
      }
      
      toast.error(errorMessage, {
        description: errorDescription,
      })
    } finally {
      setIsDeleting(null)
      setPhotoToDelete(null)
      setDeleteDialogOpen(false)
    }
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
    let progressInterval: NodeJS.Timeout | null = null

    try {
      // Simular progresso durante a busca
      progressInterval = setInterval(() => {
        setSearchProgress((prev) => {
          if (prev >= 90) {
            if (progressInterval) clearInterval(progressInterval)
            return prev
          }
          return prev + 10
        })
      }, 300)

      // Fazer busca facial real
      const matchingPhotos = await searchFacesInEvent(id, file, 0.6)
      
      if (progressInterval) clearInterval(progressInterval)
      setSearchProgress(100)

      // Converter resultados para IDs
      const resultIds = matchingPhotos.map((p) => p.id)
      setFacialResults(resultIds)

      if (resultIds.length === 0) {
        toast.info("Nenhuma foto encontrada com reconhecimento facial")
      } else {
        toast.success(`${resultIds.length} foto(s) encontrada(s) com reconhecimento facial`)
      }
    } catch (error) {
      // Limpar intervalo de progresso em caso de erro
      if (progressInterval) clearInterval(progressInterval)
      
      // Não logar erros esperados (como "nenhuma face detectada")
      const isExpectedError = error instanceof Error && 
        (error.message.toLowerCase().includes("nenhuma face detectada") ||
         error.message.toLowerCase().includes("no face detected"))
      
      if (!isExpectedError) {
        console.error("Erro na busca facial:", error)
      }
      
      // Mensagens de erro mais amigáveis
      let errorMessage = "Erro ao buscar fotos. Tente novamente."
      
      // Verificar se é um FacialSearchError (importado do módulo)
      if (error instanceof Error && 'userFriendlyMessage' in error) {
        errorMessage = (error as any).userFriendlyMessage || error.message
      } else if (error instanceof Error) {
        const errorMessageLower = error.message.toLowerCase()
        
        if (errorMessageLower.includes("nenhuma face detectada") || 
            errorMessageLower.includes("no face detected")) {
          errorMessage = "Nenhuma face detectada na imagem. Por favor, envie uma foto com seu rosto visível e bem iluminado."
        } else if (errorMessageLower.includes("permissão") || 
                   errorMessageLower.includes("permission")) {
          errorMessage = "Erro de permissão. Verifique suas configurações."
        } else if (errorMessageLower.includes("rede") || 
                   errorMessageLower.includes("network") ||
                   errorMessageLower.includes("fetch")) {
          errorMessage = "Erro de conexão. Verifique sua internet e tente novamente."
        } else if (errorMessageLower.includes("timeout")) {
          errorMessage = "A busca demorou muito. Tente novamente com uma foto mais clara."
        } else {
          // Usar a mensagem original se não for um dos casos acima
          errorMessage = error.message.replace(/^Falha na busca facial: /, "")
        }
      }
      
      toast.error(errorMessage)
      setFacialResults([])
    } finally {
      setIsSearching(false)
      setSearchProgress(0)
    }
  }

  const displayPhotos = useMemo(() => {
    if (facialResults.length > 0) {
      return eventPhotos.filter((p) => facialResults.includes(p.id))
    }
    return eventPhotos
  }, [eventPhotos, facialResults])

  // URL pública do evento para compartilhamento
  const eventShareUrl = useMemo(() => {
    if (typeof window !== "undefined") {
      return `${window.location.origin}/evento/${id}`
    }
    // Fallback para SSR / ambientes sem window
    return `https://registraae.com/evento/${id}`
  }, [id])

  const handleShareWhatsapp = () => {
    const text = `Veja suas fotos do evento ${event?.name || ""}: ${eventShareUrl}`
    const url = `https://wa.me/?text=${encodeURIComponent(text)}`
    if (typeof window !== "undefined") {
      window.open(url, "_blank", "noopener,noreferrer")
    }
  }

  const handleCopyLink = async () => {
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(eventShareUrl)
        toast.success("Link copiado!", {
          description: "Você já pode colar e compartilhar onde quiser.",
        })
      } else {
        // Fallback simples
        const dummy = document.createElement("input")
        dummy.value = eventShareUrl
        document.body.appendChild(dummy)
        dummy.select()
        document.execCommand("copy")
        document.body.removeChild(dummy)
        toast.success("Link copiado!", {
          description: "Você já pode colar e compartilhar onde quiser.",
        })
      }
    } catch (error) {
      console.error("Error copying link:", error)
      toast.error("Não foi possível copiar o link.", {
        description: "Tente novamente ou copie manualmente da barra do navegador.",
      })
    }
  }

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

  return (
    <div className="flex flex-col min-h-screen bg-background">
      <Header />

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
        {/* Upload de fotos - apenas para fotógrafo dono */}
        {isOwner && (
          <div className="mb-6 rounded-lg border border-border bg-card p-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-lg font-semibold">Gerenciar Fotos</h3>
              <Badge variant="secondary" className="text-sm">
                {eventPhotos.length} foto{eventPhotos.length !== 1 ? "s" : ""} no evento
              </Badge>
            </div>
            <PhotoUpload
              eventId={id}
              onUploadSuccess={async () => {
                // Recarregar fotos após upload bem-sucedido
                try {
                  if (event) {
                    const photos = await fetchPhotosByEventId(id, event.pricePerPhoto)
                    setEventPhotos(photos)
                  }
                } catch (error) {
                  console.error("Error reloading photos:", error)
                }
              }}
            />
          </div>
        )}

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
          <div className="flex flex-wrap items-center gap-2">
            {/* Compartilhamento do evento */}
            <Button
              variant="outline"
              size="sm"
              className="bg-transparent"
              onClick={handleShareWhatsapp}
            >
              <Share2 className="mr-2 h-4 w-4" />
              WhatsApp
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="bg-transparent"
              onClick={handleCopyLink}
            >
              <Copy className="mr-2 h-4 w-4" />
              Copiar link
            </Button>
            <Button
              variant="outline"
              size="sm"
              className={showShareQr ? "bg-accent text-accent-foreground hover:bg-accent/90" : "bg-transparent"}
              onClick={() => setShowShareQr((prev) => !prev)}
            >
              <QrCode className="mr-2 h-4 w-4" />
              QR Code
            </Button>
            {/* Carrinho */}
            <Button
              variant="outline"
              className="relative bg-transparent"
              onClick={() => setCartOpen(true)}
            >
              <ShoppingCart className="mr-2 h-4 w-4" />
              Carrinho
              {cartCount > 0 && (
                <span className="absolute -right-2 -top-2 flex h-5 w-5 items-center justify-center rounded-full bg-accent text-xs font-medium text-accent-foreground">
                  {cartCount}
                </span>
              )}
            </Button>
          </div>
        </div>

        {showShareQr && (
          <div className="mb-6 flex flex-col items-center justify-center rounded-lg border border-dashed border-border bg-card/60 p-4 sm:p-6">
            <p className="mb-3 text-sm text-muted-foreground text-center">
              Escaneie o QR Code para abrir o evento em outro dispositivo ou compartilhe a imagem.
            </p>
            <div className="rounded-lg bg-background p-3 shadow-sm">
              {/* QR Code gerado via serviço externo, sem dependência extra */}
              <Image
                src={`https://api.qrserver.com/v1/create-qr-code/?size=320x320&data=${encodeURIComponent(
                  eventShareUrl,
                )}`}
                alt="QR Code do evento"
                width={320}
                height={320}
              />
            </div>
            <p className="mt-3 break-all text-xs text-muted-foreground text-center">
              {eventShareUrl}
            </p>
          </div>
        )}

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {displayPhotos.map((photo) => (
            <PhotoCard
              key={photo.id}
              photo={photo}
              isSelected={isInCart(photo.id)}
              onSelect={handleAddToCart}
              onView={setViewingPhoto}
              onDelete={isOwner ? handleDeletePhoto : undefined}
              isOwner={!!isOwner}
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
        onAddToCart={viewingPhoto && event ? () => handleAddToCart(viewingPhoto) : undefined}
        onDelete={isOwner ? handleDeletePhoto : undefined}
        onPrevious={handlePreviousPhoto}
        onNext={handleNextPhoto}
        hasPrevious={currentPhotoIndex > 0}
        hasNext={currentPhotoIndex < eventPhotos.length - 1}
        isOwner={!!isOwner}
      />

      <CartSidebar
        isOpen={cartOpen}
        onClose={() => setCartOpen(false)}
        items={cart}
        onRemoveItem={handleRemoveFromCart}
        onCheckout={() => {
          setCartOpen(false)
          window.location.href = `/pagamento?items=${cart.map((i) => i.photo.id).join(",")}&event=${event?.id || ""}`
        }}
      />

      {cartCount > 0 && (
        <div className="fixed bottom-4 left-4 right-4 z-40 sm:hidden">
          <Button className="w-full shadow-lg" size="lg" onClick={() => setCartOpen(true)}>
            <ShoppingCart className="mr-2 h-4 w-4" />
            Ver Carrinho ({cartCount}) - R$ {cartTotal.toFixed(2)}
          </Button>
        </div>
      )}

      {/* Confirm Delete Dialog */}
      <ConfirmDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        title="Deletar Foto"
        description="Tem certeza que deseja deletar esta foto? Esta ação não pode ser desfeita."
        confirmText="Deletar"
        cancelText="Cancelar"
        onConfirm={confirmDeletePhoto}
        variant="destructive"
      />
    </div>
  )
}
