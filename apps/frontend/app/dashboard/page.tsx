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
import { Separator } from "@/components/ui/separator"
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
  Sparkles,
} from "lucide-react"
import { fetchAlbums, getCurrentUser, updateMySlug } from "@/lib/api"
import type { Album, DashboardStats, RecentSale, Wallet, AlbumBalance } from "@/lib/types"
import { useAuth } from "@/lib/contexts/auth-context"
import { Loader2 } from "lucide-react"
import { PhotoUpload } from "@/components/photo-upload"
import { AlbumFormDialog } from "@/components/album-form-dialog"
import { GeminiApiKeySettings } from "@/components/gemini-api-key-settings"

export default function DashboardPage() {
  const { user, refreshUser } = useAuth()
  const [selectedAlbumForWithdraw, setSelectedAlbumForWithdraw] = useState<string | null>(null)
  const [photographerAlbums, setPhotographerAlbums] = useState<Album[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [slugInput, setSlugInput] = useState("")
  const [isSavingSlug, setIsSavingSlug] = useState(false)
  const [slugError, setSlugError] = useState<string | null>(null)
  const [isCreateAlbumOpen, setIsCreateAlbumOpen] = useState(false)
  const [uploadAlbumId, setUploadAlbumId] = useState<string | null>(null)
  const [editingAlbum, setEditingAlbum] = useState<Album | null>(null)
  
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

  const handleAlbumSuccess = (album: Album) => {
    if (editingAlbum) {
      // Atualizar álbum na lista
      setPhotographerAlbums(photographerAlbums.map(a => a.id === album.id ? album : a))
      setEditingAlbum(null)
    } else {
      // Adicionar novo álbum à lista
      setPhotographerAlbums([...photographerAlbums, album])
    }
    loadAlbums()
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
            <TabsTrigger value="settings">Configurações</TabsTrigger>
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
                          onClick={() => setEditingAlbum(album)}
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

          {/* Settings Tab */}
          <TabsContent value="settings" className="space-y-6">
            <Card className="border-border bg-card">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Settings className="h-5 w-5" />
                  Configurações da Conta
                </CardTitle>
                <CardDescription>
                  Gerencie suas configurações e preferências
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Seu link na plataforma (slug) */}
                <div className="space-y-4">
                  <div>
                    <h3 className="text-sm font-semibold mb-2 flex items-center gap-2">
                      <Globe className="h-4 w-4" />
                      Seu link na plataforma
                    </h3>
                    <p className="text-xs text-muted-foreground mb-3">
                      Escolha o nick da sua página pública. Ex.: registraae.com/meu-nick — só letras minúsculas, números e hífens.
                    </p>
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
                  </div>

                  <Separator />

                  {/* API Key do Gemini */}
                  <div className="space-y-4">
                    <div>
                      <h3 className="text-sm font-semibold mb-2 flex items-center gap-2">
                        <Sparkles className="h-4 w-4 text-purple-500" />
                        API Key do Google Gemini (BYOK)
                      </h3>
                      <p className="text-xs text-muted-foreground mb-3">
                        Use sua própria API Key do Google Gemini para não gastar a cota do sistema. 
                        A chave é criptografada e armazenada com segurança.
                      </p>
                      <GeminiApiKeySettings />
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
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

      {/* Album Form Dialog */}
      <AlbumFormDialog
        open={isCreateAlbumOpen}
        onOpenChange={setIsCreateAlbumOpen}
        onSuccess={handleAlbumSuccess}
      />

      <AlbumFormDialog
        open={!!editingAlbum}
        onOpenChange={(open) => !open && setEditingAlbum(null)}
        editingAlbum={editingAlbum}
        onSuccess={handleAlbumSuccess}
      />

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
