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
import { Search, Download, ImageIcon, Calendar, Filter, Loader2 } from "lucide-react"
import { fetchPurchasedPhotos, downloadPhoto, downloadPhotosAsGalleryFiles } from "@/lib/api"
import { getSiteUrl } from "@/lib/site-url"
import { albumAllowsPublicAlbumSharePage } from "@/lib/utils"
import { toast } from "@/lib/utils/toast"
import type { Photo, Album } from "@/lib/types"
import { Suspense } from "react"
import Loading from "./loading"

export default function MyPhotosPage() {
  const [searchQuery, setSearchQuery] = useState("")
  const [selectedAlbum, setSelectedAlbum] = useState<string>("all")
  const [viewingPhoto, setViewingPhoto] = useState<Photo | null>(null)
  const [purchasedPhotos, setPurchasedPhotos] = useState<{ photo: Photo; album: Album }[]>([])
  const [albums, setAlbums] = useState<Album[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isDownloadingAll, setIsDownloadingAll] = useState(false)

  useEffect(() => {
    async function loadPurchasedPhotos() {
      try {
        setIsLoading(true)
        const rows = await fetchPurchasedPhotos()
        setPurchasedPhotos(rows)
        const byId = new Map<string, Album>()
        rows.forEach((r) => byId.set(r.album.id, r.album))
        setAlbums(Array.from(byId.values()))
      } catch (error) {
        console.error("Error loading purchased photos:", error)
        toast.error("Não foi possível carregar as fotos compradas", {
          description: error instanceof Error ? error.message : "Tente novamente.",
        })
        setPurchasedPhotos([])
        setAlbums([])
      } finally {
        setIsLoading(false)
      }
    }
    loadPurchasedPhotos()
  }, [])

  // Filter photos
  const filteredPhotos = useMemo(() => {
    return purchasedPhotos.filter((item) => {
      const matchesSearch = item.album.name.toLowerCase().includes(searchQuery.toLowerCase())
      const matchesAlbum = selectedAlbum === "all" || item.album.id === selectedAlbum
      return matchesSearch && matchesAlbum
    })
  }, [purchasedPhotos, searchQuery, selectedAlbum])

  // Group photos by album
  const photosByAlbum = useMemo(() => {
    const grouped: Record<string, { album: Album; photos: Photo[] }> = {}
    filteredPhotos.forEach((item) => {
      if (!grouped[item.album.id]) {
        grouped[item.album.id] = { album: item.album, photos: [] }
      }
      grouped[item.album.id].photos.push(item.photo)
    })
    return Object.values(grouped)
  }, [filteredPhotos])

  const currentPhotoIndex = useMemo(() => {
    if (!viewingPhoto) return -1
    const allPhotos = filteredPhotos.map((p) => p.photo)
    return allPhotos.findIndex((p) => p.id === viewingPhoto.id)
  }, [viewingPhoto, filteredPhotos])

  const viewingRow = useMemo(() => {
    if (!viewingPhoto) return null
    return purchasedPhotos.find((p) => p.photo.id === viewingPhoto.id) ?? null
  }, [viewingPhoto, purchasedPhotos])

  const viewingAlbum = viewingRow?.album ?? null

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

  const handleDownloadAll = async () => {
    const list = filteredPhotos.length > 0 ? filteredPhotos : purchasedPhotos
    if (list.length === 0) return
    setIsDownloadingAll(true)
    try {
      await downloadPhotosAsGalleryFiles(list.map((item) => item.photo.id))
      toast.success("Download das fotos", {
        description:
          "No telemóvel pode abrir-se a partilha para guardar na Galeria ou nos Ficheiros. No computador, cada foto descarrega em seguida.",
      })
    } catch (err) {
      toast.error("Não foi possível descarregar as fotos", {
        description: err instanceof Error ? err.message : "Tente novamente.",
        duration: 6000,
      })
    } finally {
      setIsDownloadingAll(false)
    }
  }

  if (isLoading) {
    return (
      <ProtectedRoute>
        <div className="flex min-h-screen flex-col bg-background">
          <Header />
          <div className="flex flex-1 items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-brand" />
          </div>
        </div>
      </ProtectedRoute>
    )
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
              <div className="rounded-lg bg-brand/10 p-3">
                <ImageIcon className="h-5 w-5 text-brand" />
              </div>
              <div>
                <p className="text-2xl font-bold">{purchasedPhotos.length}</p>
                <p className="text-sm text-muted-foreground">Fotos compradas</p>
              </div>
            </CardContent>
          </Card>
          <Card className="border-border bg-card">
            <CardContent className="flex items-center gap-4 p-4">
              <div className="rounded-lg bg-brand/10 p-3">
                <Calendar className="h-5 w-5 text-brand" />
              </div>
              <div>
                <p className="text-2xl font-bold">{albums.length}</p>
                <p className="text-sm text-muted-foreground">Álbuns</p>
              </div>
            </CardContent>
          </Card>
          <Card className="border-border bg-card">
            <CardContent className="flex items-center gap-4 p-4">
              <div className="rounded-lg bg-brand/10 p-3">
                <Download className="h-5 w-5 text-brand" />
              </div>
              <div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={isLoading || purchasedPhotos.length === 0 || isDownloadingAll}
                  onClick={() => void handleDownloadAll()}
                >
                  {isDownloadingAll ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Download className="mr-2 h-4 w-4" />
                  )}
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
              placeholder="Buscar por álbum..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="bg-secondary pl-10"
            />
          </div>
          <Select value={selectedAlbum} onValueChange={(value) => setSelectedAlbum(value as string)}>
            <SelectTrigger className="w-full bg-secondary sm:w-64">
              <Filter className="mr-2 h-4 w-4" />
              <SelectValue placeholder="Filtrar por álbum" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os álbuns</SelectItem>
              {albums.map((album) => (
                <SelectItem key={album.id} value={album.id}>
                  {album.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Photos by Album */}
        {purchasedPhotos.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <div className="rounded-full bg-secondary p-4">
              <ImageIcon className="h-8 w-8 text-muted-foreground" />
            </div>
            <h3 className="mt-4 font-medium">Nenhuma foto comprada ainda</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Explore os álbuns e compre suas primeiras fotos
            </p>
            <Button className="mt-4" asChild>
              <a href="/albuns">Ver Álbuns</a>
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
                setSelectedAlbum("all")
              }}
            >
              Limpar filtros
            </Button>
          </div>
        ) : (
          <div className="space-y-8">
            {photosByAlbum.map(({ album, photos }) => (
              <div key={album.id}>
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <h2 className="text-lg font-semibold">{album.name}</h2>
                    <p className="text-sm text-muted-foreground">
                      {new Date(album.date).toLocaleDateString("pt-BR", {
                        day: "2-digit",
                        month: "long",
                        year: "numeric",
                      })}{" "}
                      - {album.location}
                    </p>
                  </div>
                  <Badge variant="secondary">
                    {photos.length} foto{photos.length !== 1 ? "s" : ""}
                  </Badge>
                </div>
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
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
          album={viewingAlbum}
          sharePageUrl={
            viewingPhoto && viewingAlbum && albumAllowsPublicAlbumSharePage(viewingAlbum)
              ? `${getSiteUrl()}/album/${viewingAlbum.id}?foto=${viewingPhoto.id}`
              : null
          }
          purchasedShareUsesExpiringLink={
            !!viewingPhoto && !!viewingAlbum && !albumAllowsPublicAlbumSharePage(viewingAlbum)
          }
        />
      </Suspense>
      </div>
    </ProtectedRoute>
  )
}
