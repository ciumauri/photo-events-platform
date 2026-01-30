"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import Image from "next/image"
import { toast } from "@/lib/utils/toast"
import { Header } from "@/components/header"
import { ProtectedRoute } from "@/components/protected-route"
import { StatsCard } from "@/components/stats-card"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import {
  Calendar,
  ImageIcon,
  DollarSign,
  TrendingUp,
  Plus,
  ArrowUpRight,
  Wallet as WalletIcon,
  Clock,
  CheckCircle2,
  Upload,
  Settings,
  Pencil,
  Globe,
} from "lucide-react"
import { fetchAlbums, createAlbum, updateAlbum, getCurrentUser, updateMySlug } from "@/lib/api"
import type { Album, DashboardStats, RecentSale, Wallet, AlbumBalance } from "@/lib/types"
import { useAuth } from "@/lib/contexts/auth-context"
import { ALBUM_CATEGORIES } from "@/lib/album-categories"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Loader2 } from "lucide-react"
import { PhotoUpload } from "@/components/photo-upload"

export default function DashboardPage() {
  const { user, refreshUser } = useAuth()
  const [selectedAlbumForWithdraw, setSelectedAlbumForWithdraw] = useState<string | null>(null)
  const [photographerAlbums, setPhotographerAlbums] = useState<Album[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [slugInput, setSlugInput] = useState("")
  const [isSavingSlug, setIsSavingSlug] = useState(false)
  const [slugError, setSlugError] = useState<string | null>(null)
  const [isCreateAlbumOpen, setIsCreateAlbumOpen] = useState(false)
  const [isCreatingAlbum, setIsCreatingAlbum] = useState(false)
  const [createAlbumError, setCreateAlbumError] = useState<string | null>(null)
  const [uploadAlbumId, setUploadAlbumId] = useState<string | null>(null)
  const [editingAlbum, setEditingAlbum] = useState<Album | null>(null)
  const [isUpdatingAlbum, setIsUpdatingAlbum] = useState(false)
  const [updateAlbumError, setUpdateAlbumError] = useState<string | null>(null)
  
  // Form state
  const [albumName, setAlbumName] = useState("")
  const [albumDate, setAlbumDate] = useState("")
  const [albumLocation, setAlbumLocation] = useState("")
  const [albumCoverImage, setAlbumCoverImage] = useState("")
  const [albumCategory, setAlbumCategory] = useState<string>("outros")
  const [albumPricePerPhoto, setAlbumPricePerPhoto] = useState("")
  const [albumAllowFreeDownload, setAlbumAllowFreeDownload] = useState(false)
  const [albumAllowProgressiveDiscount, setAlbumAllowProgressiveDiscount] = useState(false)
  
  // TODO: Implementar endpoints para stats e wallet
  const recentSales: RecentSale[] = []
  const stats: DashboardStats = {
    totalAlbums: photographerAlbums.length,
    totalPhotos: 0,
    totalSales: 0,
    totalRevenue: 0,
    pendingWithdrawal: 0,
    recentSales,
  }
  const walletAlbums: AlbumBalance[] = []
  const wallet: Wallet = {
    photographerId: "",
    totalBalance: 0,
    availableBalance: 0,
    pendingBalance: 0,
    albums: walletAlbums,
  }

  const loadAlbums = async () => {
    try {
      setIsLoading(true)
      const albums = await fetchAlbums()
      // TODO: Filtrar apenas álbuns do fotógrafo logado
      setPhotographerAlbums(albums)
    } catch (error) {
      console.error("Error loading albums:", error)
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    loadAlbums()
  }, [])

  useEffect(() => {
    if (user?.slug != null && user.slug !== "") setSlugInput(user.slug)
    else if (user?.email) setSlugInput(user.email.split("@")[0].toLowerCase().replace(/[^a-z0-9-]/g, "-"))
  }, [user?.slug, user?.email])

  const handleSaveSlug = async (e: React.FormEvent) => {
    e.preventDefault()
    const slug = slugInput.trim().toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "")
    if (!slug) {
      setSlugError("Digite um nick válido (letras, números e hífens).")
      return
    }
    setIsSavingSlug(true)
    setSlugError(null)
    try {
      await updateMySlug(slug)
      await refreshUser()
      setSlugInput(slug)
      toast.success("Link atualizado!", {
        description: `Sua página pública é: ${typeof window !== "undefined" ? window.location.origin : ""}/${slug}`,
      })
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Erro ao atualizar nick. Tente outro."
      setSlugError(msg)
      toast.error("Erro ao atualizar link", { description: msg })
    } finally {
      setIsSavingSlug(false)
    }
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

      // Adicionar o novo álbum à lista
      setPhotographerAlbums([...photographerAlbums, newAlbum])
      
      toast.success("Álbum criado com sucesso!", {
        description: `${newAlbum.name} foi adicionado à sua lista de álbuns.`,
      })
      
      // Limpar formulário e fechar modal
      setAlbumName("")
      setAlbumDate("")
      setAlbumLocation("")
      setAlbumCoverImage("")
      setAlbumCategory("outros")
      setAlbumPricePerPhoto("")
      setAlbumAllowFreeDownload(false)
      setAlbumAllowProgressiveDiscount(false)
      setIsCreateAlbumOpen(false)
    } catch (error) {
      console.error("Error creating album:", error)
      const errorMessage = error instanceof Error ? error.message : "Erro ao criar álbum"
      setCreateAlbumError(errorMessage)
      toast.error("Erro ao criar álbum", {
        description: errorMessage,
      })
    } finally {
      setIsCreatingAlbum(false)
    }
  }

  const handleEditAlbum = (album: Album) => {
    setEditingAlbum(album)
    setAlbumName(album.name)
    setAlbumDate(new Date(album.date).toISOString().split('T')[0])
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

      // Atualizar o álbum na lista
      setPhotographerAlbums(photographerAlbums.map(a => a.id === updatedAlbum.id ? updatedAlbum : a))
      
      toast.success("Álbum atualizado com sucesso!", {
        description: `As alterações em ${updatedAlbum.name} foram salvas.`,
      })
      
      // Limpar formulário e fechar modal
      setEditingAlbum(null)
      setAlbumName("")
      setAlbumDate("")
      setAlbumLocation("")
      setAlbumCoverImage("")
      setAlbumCategory("outros")
      setAlbumPricePerPhoto("")
      setAlbumAllowFreeDownload(false)
      setAlbumAllowProgressiveDiscount(false)
    } catch (error) {
      console.error("Error updating album:", error)
      const errorMessage = error instanceof Error ? error.message : "Erro ao atualizar álbum"
      setUpdateAlbumError(errorMessage)
      toast.error("Erro ao atualizar álbum", {
        description: errorMessage,
      })
    } finally {
      setIsUpdatingAlbum(false)
    }
  }

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
    }).format(value)
  }

  const formatDate = (date: Date) => {
    return new Intl.DateTimeFormat("pt-BR", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    }).format(date)
  }

  return (
    <ProtectedRoute allowedRoles={["PHOTOGRAPHER"]}>
      <div className="flex flex-col min-h-screen bg-background">
        <Header />

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Page Header */}
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold sm:text-3xl">Dashboard</h1>
            <p className="mt-1 text-muted-foreground">
              Gerencie seus álbuns e acompanhe suas vendas
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm">
              <Settings className="mr-2 h-4 w-4" />
              Configuracoes
            </Button>
            <Button size="sm" onClick={() => setIsCreateAlbumOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Novo álbum
            </Button>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatsCard
            title="Total de Álbuns"
            value={stats.totalAlbums}
            icon={Calendar}
            trend={{ value: 12, isPositive: true }}
          />
          <StatsCard
            title="Fotos Enviadas"
            value={stats.totalPhotos.toLocaleString()}
            icon={ImageIcon}
          />
          <StatsCard
            title="Vendas Totais"
            value={stats.totalSales}
            icon={TrendingUp}
            trend={{ value: 8, isPositive: true }}
          />
          <StatsCard
            title="Receita Total"
            value={formatCurrency(stats.totalRevenue)}
            icon={DollarSign}
            description={`${formatCurrency(stats.pendingWithdrawal)} pendente`}
          />
        </div>

        <Tabs defaultValue="overview" className="space-y-6">
          <TabsList className="bg-secondary">
            <TabsTrigger value="overview">Visao Geral</TabsTrigger>
            <TabsTrigger value="albums">Meus álbuns</TabsTrigger>
            <TabsTrigger value="wallet">Carteira</TabsTrigger>
          </TabsList>

          {/* Overview Tab */}
          <TabsContent value="overview" className="space-y-6">
            {/* Seu link na plataforma (slug) */}
            <Card className="border-border bg-card">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Globe className="h-5 w-5" />
                  Seu link na plataforma
                </CardTitle>
                <CardDescription>
                  Escolha o nick da sua página pública. Ex.: registraae.com/meu-nick — só letras minúsculas, números e hífens.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSaveSlug} className="flex flex-col gap-4 sm:flex-row sm:items-end sm:gap-3">
                  <div className="flex-1 space-y-2">
                    <Label htmlFor="slug">Seu nick (slug)</Label>
                    <Input
                      id="slug"
                      value={slugInput}
                      onChange={(e) => {
                        setSlugInput(e.target.value.replace(/\s+/g, "-").replace(/[^a-z0-9-]/gi, "").toLowerCase())
                        setSlugError(null)
                      }}
                      placeholder="meu-nick"
                      className="font-mono"
                    />
                    <p className="text-xs text-muted-foreground">
                      Prévia: {typeof window !== "undefined" ? window.location.origin : ""}/{slugInput || "meu-nick"}
                    </p>
                    {slugError && (
                      <p className="text-sm text-destructive">{slugError}</p>
                    )}
                  </div>
                  <Button type="submit" disabled={isSavingSlug}>
                    {isSavingSlug ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Salvando...
                      </>
                    ) : (
                      "Salvar link"
                    )}
                  </Button>
                </form>
              </CardContent>
            </Card>

            <div className="grid gap-6 lg:grid-cols-2">
              {/* Recent Sales */}
              <Card className="border-border bg-card">
                <CardHeader>
                  <CardTitle>Vendas Recentes</CardTitle>
                  <CardDescription>Últimas vendas dos seus álbuns</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {stats.recentSales.map((sale) => (
                      <div key={sale.id} className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent/10">
                            <ImageIcon className="h-5 w-5 text-accent" />
                          </div>
                          <div>
                            <p className="text-sm font-medium line-clamp-1">{sale.albumName}</p>
                            <p className="text-xs text-muted-foreground">{formatDate(sale.date)}</p>
                          </div>
                        </div>
                        <span className="font-medium text-accent">
                          +{formatCurrency(sale.amount)}
                        </span>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              {/* Wallet Summary */}
              <Card className="border-border bg-card">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <WalletIcon className="h-5 w-5" />
                    Carteira
                  </CardTitle>
                  <CardDescription>Resumo do seu saldo</CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="rounded-lg bg-accent/10 p-4">
                      <p className="text-sm text-muted-foreground">Disponivel para saque</p>
                      <p className="mt-1 text-2xl font-bold text-accent">
                        {formatCurrency(wallet.availableBalance)}
                      </p>
                    </div>
                    <div className="rounded-lg bg-secondary p-4">
                      <p className="text-sm text-muted-foreground">Pendente</p>
                      <p className="mt-1 text-2xl font-bold">
                        {formatCurrency(wallet.pendingBalance)}
                      </p>
                    </div>
                  </div>
                  <div>
                    <div className="mb-2 flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">Saldo Total</span>
                      <span className="font-medium">{formatCurrency(wallet.totalBalance)}</span>
                    </div>
                    <Progress
                      value={(wallet.availableBalance / wallet.totalBalance) * 100}
                      className="h-2"
                    />
                  </div>
                  <Button className="w-full">Solicitar Saque</Button>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Albums Tab */}
          <TabsContent value="albums" className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {photographerAlbums.map((album) => {
                const albumWallet = wallet.albums.find((a) => a.albumId === album.id)
                return (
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
                        {new Date(album.date).toLocaleDateString("pt-BR")} - {album.location}
                      </p>
                      {albumWallet && (
                        <div className="mt-4 space-y-2">
                          <div className="flex items-center justify-between text-sm">
                            <span className="text-muted-foreground">Vendas</span>
                            <span className="font-medium">
                              {formatCurrency(albumWallet.totalSales)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-sm">
                            <span className="flex items-center gap-1 text-muted-foreground">
                              <CheckCircle2 className="h-3 w-3 text-success" />
                              Disponivel
                            </span>
                            <span className="font-medium text-success">
                              {formatCurrency(albumWallet.availableAmount)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-sm">
                            <span className="flex items-center gap-1 text-muted-foreground">
                              <Clock className="h-3 w-3" />
                              Pendente
                            </span>
                            <span>{formatCurrency(albumWallet.pendingAmount)}</span>
                          </div>
                        </div>
                      )}
                      <div className="mt-4 flex gap-2">
                        <Button variant="outline" size="sm" className="flex-1 bg-transparent" asChild>
                          <Link href={`/album/${album.id}`}>
                            <ArrowUpRight className="mr-1 h-4 w-4" />
                            Ver
                          </Link>
                        </Button>
                        <Button 
                          variant="outline" 
                          size="sm" 
                          className="flex-1 bg-transparent"
                          onClick={() => handleEditAlbum(album)}
                        >
                          <Pencil className="mr-1 h-4 w-4" />
                          Editar
                        </Button>
                        <Button 
                          variant="outline" 
                          size="sm" 
                          className="flex-1 bg-transparent"
                          onClick={() => setUploadAlbumId(album.id)}
                        >
                          <Upload className="mr-1 h-4 w-4" />
                          Enviar
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          </TabsContent>

          {/* Wallet Tab */}
          <TabsContent value="wallet" className="space-y-6">
            <Card className="border-border bg-card">
              <CardHeader>
                <CardTitle>Saldo por álbum</CardTitle>
                <CardDescription>
                  Gerencie seus saques por álbum. Cada saque é vinculado a um álbum específico.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow className="border-border">
                      <TableHead>Álbum</TableHead>
                      <TableHead className="text-right">Total Vendido</TableHead>
                      <TableHead className="text-right">Disponivel</TableHead>
                      <TableHead className="text-right">Pendente</TableHead>
                      <TableHead className="text-right">Sacado</TableHead>
                      <TableHead className="text-right">Acao</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {wallet.albums.map((albumBalance) => (
                      <TableRow key={albumBalance.albumId} className="border-border">
                        <TableCell className="font-medium">{albumBalance.albumName}</TableCell>
                        <TableCell className="text-right">
                          {formatCurrency(albumBalance.totalSales)}
                        </TableCell>
                        <TableCell className="text-right text-success">
                          {formatCurrency(albumBalance.availableAmount)}
                        </TableCell>
                        <TableCell className="text-right text-muted-foreground">
                          {formatCurrency(albumBalance.pendingAmount)}
                        </TableCell>
                        <TableCell className="text-right">
                          {formatCurrency(albumBalance.withdrawnAmount)}
                        </TableCell>
                        <TableCell className="text-right">
                          <Dialog>
                            <DialogTrigger
                              render={(props) => (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  disabled={albumBalance.availableAmount === 0}
                                  {...props}
                                >
                                  Sacar
                                </Button>
                              )}
                            />
                            <DialogContent className="border-border bg-card">
                              <DialogHeader>
                                <DialogTitle>Solicitar Saque</DialogTitle>
                                <DialogDescription>
                                  Saque do álbum: {albumBalance.albumName}
                                </DialogDescription>
                              </DialogHeader>
                              <div className="space-y-4 py-4">
                                <div className="rounded-lg bg-accent/10 p-4">
                                  <p className="text-sm text-muted-foreground">Disponivel para saque</p>
                                  <p className="text-2xl font-bold text-accent">
                                    {formatCurrency(albumBalance.availableAmount)}
                                  </p>
                                </div>
                                <div className="space-y-2">
                                  <Label htmlFor="amount">Valor do saque</Label>
                                  <Input
                                    id="amount"
                                    type="number"
                                    placeholder="0,00"
                                    max={albumBalance.availableAmount}
                                    className="bg-secondary"
                                  />
                                </div>
                                <div className="space-y-2">
                                  <Label htmlFor="pix">Chave PIX</Label>
                                  <Input
                                    id="pix"
                                    placeholder="Sua chave PIX"
                                    className="bg-secondary"
                                  />
                                </div>
                              </div>
                              <DialogFooter>
                                <Button variant="outline">Cancelar</Button>
                                <Button>Confirmar Saque</Button>
                              </DialogFooter>
                            </DialogContent>
                          </Dialog>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>

            {/* Total Summary */}
            <Card className="border-border bg-card">
              <CardContent className="flex flex-col items-center justify-between gap-4 p-6 sm:flex-row">
                <div>
                  <p className="text-sm text-muted-foreground">Saldo total disponivel</p>
                  <p className="text-3xl font-bold text-accent">
                    {formatCurrency(wallet.availableBalance)}
                  </p>
                </div>
                <Button size="lg">
                  <WalletIcon className="mr-2 h-4 w-4" />
                  Sacar Tudo
                </Button>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>

      {/* Create Album Dialog */}
      <Dialog open={isCreateAlbumOpen} onOpenChange={setIsCreateAlbumOpen}>
        <DialogContent className="border-border bg-card w-[95vw] max-w-2xl max-h-[90dvh] overflow-y-auto p-4 sm:p-6 rounded-lg">
          <DialogHeader>
            <DialogTitle>Criar novo álbum</DialogTitle>
            <DialogDescription>
              Preencha os dados do novo álbum
            </DialogDescription>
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
              <Label htmlFor="albumCoverImage">URL da Imagem de Capa</Label>
              <Input
                id="albumCoverImage"
                value={albumCoverImage}
                onChange={(e) => setAlbumCoverImage(e.target.value)}
                placeholder="https://..."
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="albumCategory">Categoria</Label>
                <Select value={albumCategory} onValueChange={(value: any) => setAlbumCategory(value)}>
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

            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <Label className="text-sm text-muted-foreground">Download gratuito — Permitir download gratuito das fotos</Label>
              <Switch
                checked={albumAllowFreeDownload}
                onCheckedChange={setAlbumAllowFreeDownload}
              />
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <Label className="text-sm text-muted-foreground">Desconto progressivo — ≥2 fotos 5%, ≥5 10%, ≥10 20%</Label>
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

      {/* Edit Album Dialog */}
      <Dialog open={!!editingAlbum} onOpenChange={(open) => !open && setEditingAlbum(null)}>
        <DialogContent className="border-border bg-card w-[95vw] max-w-2xl max-h-[90dvh] overflow-y-auto p-4 sm:p-6 rounded-lg">
          <DialogHeader>
            <DialogTitle>Editar álbum</DialogTitle>
            <DialogDescription>
              Atualize as informações do álbum.
            </DialogDescription>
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
                name="name"
                value={albumName}
                onChange={(e) => setAlbumName(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-date">Data *</Label>
              <Input
                id="edit-date"
                name="date"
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
                name="location"
                value={albumLocation}
                onChange={(e) => setAlbumLocation(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-cover_image">URL da imagem de capa</Label>
              <Input
                id="edit-cover_image"
                name="cover_image"
                value={albumCoverImage}
                onChange={(e) => setAlbumCoverImage(e.target.value)}
                placeholder="https://..."
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="edit-category">Categoria</Label>
                <Select
                  name="category"
                  value={albumCategory}
                  onValueChange={(value) => setAlbumCategory(value as Album["category"])}
                  required
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione uma categoria" />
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
                <Label htmlFor="edit-price_per_photo">Preço por foto (R$)</Label>
                <Input
                  id="edit-price_per_photo"
                  name="price_per_photo"
                  type="number"
                  step="0.01"
                  value={albumPricePerPhoto}
                  onChange={(e) => setAlbumPricePerPhoto(e.target.value)}
                  required
                />
              </div>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <Label className="text-sm text-muted-foreground">Download gratuito — Permitir download gratuito das fotos</Label>
              <Switch
                checked={albumAllowFreeDownload}
                onCheckedChange={setAlbumAllowFreeDownload}
              />
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <Label className="text-sm text-muted-foreground">Desconto progressivo — ≥2 fotos 5%, ≥5 10%, ≥10 20%</Label>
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
                    Atualizando...
                  </>
                ) : (
                  "Atualizar álbum"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Upload Photos Dialog */}
      <Dialog open={!!uploadAlbumId} onOpenChange={(open) => !open && setUploadAlbumId(null)}>
        <DialogContent className="border-border bg-card w-[95vw] max-w-2xl max-h-[90dvh] overflow-y-auto p-4 sm:p-6 rounded-lg">
          <DialogHeader>
            <DialogTitle>Enviar Fotos</DialogTitle>
            <DialogDescription>
              Selecione as fotos para enviar ao álbum
            </DialogDescription>
          </DialogHeader>
          {uploadAlbumId && (
            <PhotoUpload
              albumId={uploadAlbumId}
              onUploadSuccess={async () => {
                setUploadAlbumId(null)
                // Recarregar álbuns para atualizar contagem de fotos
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
      </div>
    </ProtectedRoute>
  )
}
