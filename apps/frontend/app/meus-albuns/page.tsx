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
import { fetchAlbums, createAlbum, updateAlbum } from "@/lib/api"
import type { Album } from "@/lib/types"
import { useAuth } from "@/lib/contexts/auth-context"
import { ALBUM_CATEGORIES } from "@/lib/album-categories"
import { PhotoUpload } from "@/components/photo-upload"

export default function MeusAlbunsPage() {
  const { user } = useAuth()
  const [albums, setAlbums] = useState<Album[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isCreateAlbumOpen, setIsCreateAlbumOpen] = useState(false)
  const [isCreatingAlbum, setIsCreatingAlbum] = useState(false)
  const [createAlbumError, setCreateAlbumError] = useState<string | null>(null)
  const [editingAlbum, setEditingAlbum] = useState<Album | null>(null)
  const [isUpdatingAlbum, setIsUpdatingAlbum] = useState(false)
  const [updateAlbumError, setUpdateAlbumError] = useState<string | null>(null)
  const [uploadAlbumId, setUploadAlbumId] = useState<string | null>(null)

  const [albumName, setAlbumName] = useState("")
  const [albumDate, setAlbumDate] = useState("")
  const [albumLocation, setAlbumLocation] = useState("")
  const [albumCoverImage, setAlbumCoverImage] = useState("")
  const [albumCategory, setAlbumCategory] = useState<string>("outros")
  const [albumPricePerPhoto, setAlbumPricePerPhoto] = useState("")
  const [albumAllowFreeDownload, setAlbumAllowFreeDownload] = useState(false)
  const [albumAllowProgressiveDiscount, setAlbumAllowProgressiveDiscount] = useState(false)

  const loadAlbums = useCallback(async () => {
    try {
      setIsLoading(true)
      const data = await fetchAlbums()
      setAlbums(data)
    } catch (err) {
      console.error("Error loading albums:", err)
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    loadAlbums()
  }, [loadAlbums])

  const myAlbums =
    user?.role === "PHOTOGRAPHER" ? albums.filter((a) => a.photographerId === user.id) : []

  const resetForm = () => {
    setAlbumName("")
    setAlbumDate("")
    setAlbumLocation("")
    setAlbumCoverImage("")
    setAlbumCategory("outros")
    setAlbumPricePerPhoto("")
    setAlbumAllowFreeDownload(false)
    setAlbumAllowProgressiveDiscount(false)
    setCreateAlbumError(null)
    setUpdateAlbumError(null)
  }

  const handleCreateAlbum = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsCreatingAlbum(true)
    setCreateAlbumError(null)
    try {
      const newAlbum = await createAlbum({
        name: albumName,
        date: new Date(albumDate).toISOString(),
        location: albumLocation || undefined,
        cover_image: albumCoverImage || undefined,
        category: albumCategory,
        price_per_photo: albumPricePerPhoto ? parseFloat(albumPricePerPhoto) : undefined,
        allow_free_download: albumAllowFreeDownload,
        allow_progressive_discount: albumAllowProgressiveDiscount,
        status: "PUBLISHED",
      })
      setAlbums((prev) => [...prev, newAlbum])
      toast.success("Álbum criado com sucesso!", {
        description: `${newAlbum.name} foi adicionado à sua lista.`,
      })
      resetForm()
      setIsCreateAlbumOpen(false)
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Erro ao criar álbum"
      setCreateAlbumError(msg)
      toast.error("Erro ao criar álbum", { description: msg })
    } finally {
      setIsCreatingAlbum(false)
    }
  }

  const handleEditAlbum = (album: Album) => {
    setEditingAlbum(album)
    setAlbumName(album.name)
    setAlbumDate(new Date(album.date).toISOString().split("T")[0])
    setAlbumLocation(album.location || "")
    setAlbumCoverImage(album.coverImage || "")
    setAlbumCategory(album.category)
    setAlbumPricePerPhoto(album.pricePerPhoto.toString())
    setAlbumAllowFreeDownload(album.allowFreeDownload ?? false)
    setAlbumAllowProgressiveDiscount(album.allowProgressiveDiscount ?? false)
    setUpdateAlbumError(null)
  }

  const handleUpdateAlbum = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingAlbum) return
    setIsUpdatingAlbum(true)
    setUpdateAlbumError(null)
    try {
      const updatedAlbum = await updateAlbum(editingAlbum.id, {
        name: albumName,
        date: new Date(albumDate).toISOString(),
        location: albumLocation || undefined,
        cover_image: albumCoverImage || undefined,
        category: albumCategory,
        price_per_photo: albumPricePerPhoto ? parseFloat(albumPricePerPhoto) : undefined,
        allow_free_download: albumAllowFreeDownload,
        allow_progressive_discount: albumAllowProgressiveDiscount,
      })
      setAlbums((prev) => prev.map((a) => (a.id === updatedAlbum.id ? updatedAlbum : a)))
      toast.success("Álbum atualizado!", {
        description: `As alterações em ${updatedAlbum.name} foram salvas.`,
      })
      setEditingAlbum(null)
      resetForm()
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Erro ao atualizar álbum"
      setUpdateAlbumError(msg)
      toast.error("Erro ao atualizar álbum", { description: msg })
    } finally {
      setIsUpdatingAlbum(false)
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
                Meus álbuns
              </h1>
              <p className="mt-1 text-muted-foreground">
                Sua página. Crie, edite e envie fotos dos seus álbuns.
              </p>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" asChild>
                <Link href="/dashboard">
                  <LayoutDashboard className="mr-2 h-4 w-4" />
                  Dashboard
                </Link>
              </Button>
              <Button size="sm" onClick={() => { resetForm(); setIsCreateAlbumOpen(true) }}>
                <Plus className="mr-2 h-4 w-4" />
                Novo álbum
              </Button>
            </div>
          </div>

          {isLoading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : myAlbums.length === 0 ? (
            <Card className="border-border bg-card">
              <CardContent className="flex flex-col items-center justify-center py-16 text-center">
                <Calendar className="h-12 w-12 text-muted-foreground" />
                <h2 className="mt-4 text-lg font-semibold">Nenhum álbum ainda</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Crie seu primeiro álbum para começar.
                </p>
                <Button className="mt-6" onClick={() => { resetForm(); setIsCreateAlbumOpen(true) }}>
                  <Plus className="mr-2 h-4 w-4" />
                  Criar primeiro álbum
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {myAlbums.map((album) => (
                <Card key={album.id} className="border-border bg-card">
                  <div className="relative aspect-video overflow-hidden rounded-t-lg">
                    <Image
                      src={album.coverImage || "/placeholder.svg"}
                      alt={album.name}
                      fill
                      className="object-cover"
                      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                    />
                    <div className="absolute inset-0 bg-linear-to-t from-background/80 to-transparent" />
                    <Badge className="absolute right-2 top-2 bg-accent text-accent-foreground">
                      {album.totalPhotos} fotos
                    </Badge>
                  </div>
                  <CardContent className="p-4">
                    <h3 className="font-semibold line-clamp-1">{album.name}</h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {new Date(album.date).toLocaleDateString("pt-BR")} — {album.location}
                    </p>
                    <div className="mt-4 flex gap-2">
                      <Button variant="outline" size="sm" className="flex-1" asChild>
                        <Link href={`/album/${album.id}`}>
                          <ArrowUpRight className="mr-1 h-4 w-4" />
                          Ver
                        </Link>
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleEditAlbum(album)}
                      >
                        <Pencil className="mr-1 h-4 w-4" />
                        Editar
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setUploadAlbumId(album.id)}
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

      {/* Criar álbum */}
      <Dialog open={isCreateAlbumOpen} onOpenChange={setIsCreateAlbumOpen}>
        <DialogContent className="border-border bg-card w-[95vw] max-w-2xl max-h-[90dvh] overflow-y-auto p-4 sm:p-6 rounded-lg">
          <DialogHeader>
            <DialogTitle>Criar novo álbum</DialogTitle>
            <DialogDescription>Preencha os dados do novo álbum.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateAlbum} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="albumName">Nome do álbum *</Label>
              <Input
                id="albumName"
                value={albumName}
                onChange={(e) => setAlbumName(e.target.value)}
                placeholder="Ex: Casamento João e Maria"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="albumDate">Data do álbum *</Label>
              <Input
                id="albumDate"
                type="datetime-local"
                value={albumDate}
                onChange={(e) => setAlbumDate(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="albumLocation">Localização</Label>
              <Input
                id="albumLocation"
                value={albumLocation}
                onChange={(e) => setAlbumLocation(e.target.value)}
                placeholder="Ex: São Paulo, SP"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="albumCoverImage">URL da imagem de capa</Label>
              <Input
                id="albumCoverImage"
                value={albumCoverImage}
                onChange={(e) => setAlbumCoverImage(e.target.value)}
                placeholder="https://..."
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Categoria</Label>
                <Select value={albumCategory} onValueChange={(v) => setAlbumCategory(String(v ?? ""))}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ALBUM_CATEGORIES.map((c) => (
                      <SelectItem key={c.value} value={c.value}>
                        {c.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="albumPricePerPhoto">Preço por foto (R$)</Label>
                <Input
                  id="albumPricePerPhoto"
                  type="number"
                  step="0.01"
                  min="0"
                  value={albumPricePerPhoto}
                  onChange={(e) => setAlbumPricePerPhoto(e.target.value)}
                  placeholder="0.00"
                />
              </div>
            </div>
            <div className="flex items-center justify-between gap-4">
              <Label className="text-sm text-muted-foreground">Download gratuito</Label>
              <Switch
                checked={albumAllowFreeDownload}
                onCheckedChange={setAlbumAllowFreeDownload}
              />
            </div>
            <div className="flex items-center justify-between gap-4">
              <Label className="text-sm text-muted-foreground">Desconto progressivo (≥2 fotos 5%, ≥5 10%, ≥10 20%)</Label>
              <Switch
                checked={albumAllowProgressiveDiscount}
                onCheckedChange={setAlbumAllowProgressiveDiscount}
              />
            </div>
            {createAlbumError && (
              <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
                {createAlbumError}
              </div>
            )}
            <DialogFooter className="flex-col-reverse gap-2 sm:flex-row sm:gap-0">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsCreateAlbumOpen(false)}
                disabled={isCreatingAlbum}
                className="w-full sm:w-auto"
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={isCreatingAlbum} className="w-full sm:w-auto">
                {isCreatingAlbum ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Criando...
                  </>
                ) : (
                  "Criar álbum"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Editar álbum */}
      <Dialog open={!!editingAlbum} onOpenChange={(open) => !open && setEditingAlbum(null)}>
        <DialogContent className="border-border bg-card w-[95vw] max-w-2xl max-h-[90dvh] overflow-y-auto p-4 sm:p-6 rounded-lg">
          <DialogHeader>
            <DialogTitle>Editar álbum</DialogTitle>
            <DialogDescription>Atualize as informações do álbum.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleUpdateAlbum} className="space-y-4 py-2">
            {updateAlbumError && (
              <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
                {updateAlbumError}
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="edit-name">Nome *</Label>
              <Input
                id="edit-name"
                value={albumName}
                onChange={(e) => setAlbumName(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-date">Data *</Label>
              <Input
                id="edit-date"
                type="date"
                value={albumDate}
                onChange={(e) => setAlbumDate(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-location">Localização</Label>
              <Input
                id="edit-location"
                value={albumLocation}
                onChange={(e) => setAlbumLocation(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-cover_image">URL da imagem de capa</Label>
              <Input
                id="edit-cover_image"
                value={albumCoverImage}
                onChange={(e) => setAlbumCoverImage(e.target.value)}
                placeholder="https://..."
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Categoria</Label>
                <Select value={albumCategory} onValueChange={(v) => setAlbumCategory(String(v ?? ""))}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ALBUM_CATEGORIES.map((c) => (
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
                  value={albumPricePerPhoto}
                  onChange={(e) => setAlbumPricePerPhoto(e.target.value)}
                />
              </div>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <Label className="text-sm text-muted-foreground">Download gratuito</Label>
              <Switch
                checked={albumAllowFreeDownload}
                onCheckedChange={setAlbumAllowFreeDownload}
              />
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <Label className="text-sm text-muted-foreground">Desconto progressivo</Label>
              <Switch
                checked={albumAllowProgressiveDiscount}
                onCheckedChange={setAlbumAllowProgressiveDiscount}
              />
            </div>
            <DialogFooter className="flex-col-reverse gap-2 sm:flex-row sm:gap-0">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingAlbum(null)}
                disabled={isUpdatingAlbum}
                className="w-full sm:w-auto"
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={isUpdatingAlbum} className="w-full sm:w-auto">
                {isUpdatingAlbum ? (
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
      <Dialog open={!!uploadAlbumId} onOpenChange={(open) => !open && setUploadAlbumId(null)}>
        <DialogContent className="border-border bg-card w-[95vw] max-w-2xl max-h-[90dvh] overflow-y-auto p-4 sm:p-6 rounded-lg">
          <DialogHeader>
            <DialogTitle>Enviar fotos</DialogTitle>
            <DialogDescription>Selecione as fotos para enviar ao álbum.</DialogDescription>
          </DialogHeader>
          {uploadAlbumId && (
            <PhotoUpload
              albumId={uploadAlbumId}
              onUploadSuccess={async () => {
                setUploadAlbumId(null)
                await loadAlbums()
              }}
            />
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setUploadAlbumId(null)}>
              Fechar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </ProtectedRoute>
  )
}
