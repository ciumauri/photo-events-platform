"use client"

import { useState, useEffect, useMemo } from "react"
import Link from "next/link"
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
  Trash2,
  FolderPlus,
} from "lucide-react"
import { fetchMyAlbums, deleteAlbum, fetchDashboardStats, fetchDashboardWallet, updateMySlug } from "@/lib/api"
import { ALBUM_DEFAULT_COVER_IMAGE } from "@/lib/api/albums"
import { AlbumCoverMedia } from "@/components/album-cover-media"
import type { Album, DashboardStats, RecentSale, Wallet, AlbumBalance } from "@/lib/types"
import { useAuth } from "@/lib/contexts/auth-context"
import { Loader2 } from "lucide-react"
import { PhotoUpload } from "@/components/photo-upload"
import { AlbumFormDialog } from "@/components/album-form-dialog"
import { ConfirmDialog } from "@/components/confirm-dialog"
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
  const [albumToDelete, setAlbumToDelete] = useState<Album | null>(null)
  const [parentForSubalbum, setParentForSubalbum] = useState<{ id: string; name: string } | null>(null)
  const [stats, setStats] = useState<DashboardStats | null>(null)
  const [wallet, setWallet] = useState<Wallet | null>(null)
  const [statsLoading, setStatsLoading] = useState(true)

  const loadAlbums = async () => {
    try {
      setIsLoading(true)
      const albums = await fetchMyAlbums()
      setPhotographerAlbums(albums)
    } catch (error) {
      console.error("Error loading albums:", error)
    } finally {
      setIsLoading(false)
    }
  }

  const handleConfirmDeleteAlbum = async () => {
    if (!albumToDelete) return
    try {
      await deleteAlbum(albumToDelete.id)
      toast.success("Álbum excluído")
      setAlbumToDelete(null)
      await loadAlbums()
      await loadDashboardData()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao excluir álbum")
    }
  }

  const loadDashboardData = async () => {
    try {
      setStatsLoading(true)
      const [statsRes, walletRes] = await Promise.all([
        fetchDashboardStats(),
        fetchDashboardWallet(),
      ])
      setStats(statsRes)
      setWallet(walletRes)
    } catch (error) {
      console.error("Error loading dashboard:", error)
    } finally {
      setStatsLoading(false)
    }
  }

  useEffect(() => {
    loadAlbums()
    loadDashboardData()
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
      setPhotographerAlbums(photographerAlbums.map(a => a.id === album.id ? album : a))
      setEditingAlbum(null)
    } else {
      setPhotographerAlbums([...photographerAlbums, album])
    }
    loadAlbums()
    loadDashboardData()
  }

  /** Só raiz na lista; pastas na página do álbum pai (Sessões e datas) */
  const rootAlbumsForList = useMemo(() => {
    return photographerAlbums
      .filter((a) => !a.parentAlbumId)
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
  }, [photographerAlbums])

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

        <main className="mx-auto w-full max-w-7xl overflow-x-hidden px-4 py-8 sm:px-6 lg:px-8">
          {/* Page Header */}
          <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="text-2xl font-bold sm:text-3xl">Dashboard</h1>
              <p className="mt-1 text-muted-foreground">
                Gerencie seus álbuns e acompanhe suas vendas
              </p>
            </div>
            <div className="flex gap-2">
              <Button size="sm" onClick={() => setIsCreateAlbumOpen(true)}>
                <Plus className="h-4 w-4" />
                Novo álbum
              </Button>
            </div>
          </div>

          {/* Stats Grid */}
          <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatsCard
              title="Total de Álbuns"
              value={stats?.totalAlbums ?? photographerAlbums.length}
              icon={Calendar}
            />
            <StatsCard
              title="Fotos Enviadas"
              value={(stats?.totalPhotos ?? 0).toLocaleString()}
              icon={ImageIcon}
            />
            <StatsCard
              title="Vendas Totais"
              value={stats?.totalSales ?? 0}
              icon={TrendingUp}
            />
            <StatsCard
              title="Receita Total"
              value={formatCurrency(stats?.totalRevenue ?? 0)}
              icon={DollarSign}
              description={stats?.pendingWithdrawal != null && stats.pendingWithdrawal > 0 ? `${formatCurrency(stats.pendingWithdrawal)} pendente` : undefined}
            />
          </div>

          <Tabs defaultValue="overview" className="w-full min-w-0 max-w-full overflow-x-hidden space-y-6">
            <TabsList className="bg-secondary">
              <TabsTrigger
                value="overview"
                className="cursor-pointer hover:bg-brand/15 hover:text-brand data-[state=active]:bg-brand data-[state=active]:text-white data-[state=active]:hover:bg-brand data-[state=active]:hover:text-white"
              >
                Visao Geral
              </TabsTrigger>
              <TabsTrigger
                value="albums"
                className="cursor-pointer hover:bg-brand/15 hover:text-brand data-[state=active]:bg-brand data-[state=active]:text-white data-[state=active]:hover:bg-brand data-[state=active]:hover:text-white"
              >
                Meus álbuns
              </TabsTrigger>
              <TabsTrigger
                value="wallet"
                className="cursor-pointer hover:bg-brand/15 hover:text-brand data-[state=active]:bg-brand data-[state=active]:text-white data-[state=active]:hover:bg-brand data-[state=active]:hover:text-white"
              >
                Carteira
              </TabsTrigger>
              <TabsTrigger
                value="settings"
                className="cursor-pointer hover:bg-brand/15 hover:text-brand data-[state=active]:bg-brand data-[state=active]:text-white data-[state=active]:hover:bg-brand data-[state=active]:hover:text-white"
              >
                Configurações
              </TabsTrigger>
            </TabsList>

            <TabsContent value="overview" className="w-full max-w-full min-w-0 overflow-x-hidden space-y-6">
              <div className="grid w-full max-w-full min-w-0 gap-6 lg:grid-cols-2">
                {/* Recent Sales */}
                <Card className="border-border bg-card">
                  <CardHeader>
                    <CardTitle>Vendas Recentes</CardTitle>
                    <CardDescription>Últimas vendas dos seus álbuns</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      {(stats?.recentSales ?? []).length === 0 && !statsLoading && (
                        <p className="text-sm text-muted-foreground">Nenhuma venda recente</p>
                      )}
                      {(stats?.recentSales ?? []).map((sale) => (
                        <div key={sale.id} className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand/10">
                              <ImageIcon className="h-5 w-5 text-brand" />
                            </div>
                            <div>
                              <p className="text-sm font-medium line-clamp-1">{sale.albumName}</p>
                              <p className="text-xs text-muted-foreground">{formatDate(sale.date)}</p>
                            </div>
                          </div>
                          <span className="font-medium text-brand">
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
                      <div className="rounded-lg bg-brand/10 p-4">
                        <p className="text-sm text-muted-foreground">Disponível para saque</p>
                        <p className="mt-1 text-2xl font-bold text-brand">
                          {formatCurrency(wallet?.availableBalance ?? 0)}
                        </p>
                      </div>
                      <div className="rounded-lg bg-secondary p-4">
                        <p className="text-sm text-muted-foreground">Pendente</p>
                        <p className="mt-1 text-2xl font-bold">
                          {formatCurrency(wallet?.pendingBalance ?? 0)}
                        </p>
                      </div>
                    </div>
                    <div>
                      <div className="mb-2 flex items-center justify-between text-sm">
                        <span className="text-muted-foreground">Saldo Total</span>
                        <span className="font-medium">{formatCurrency(wallet?.totalBalance ?? 0)}</span>
                      </div>
                      <Progress
                        value={wallet?.totalBalance && wallet.totalBalance > 0
                          ? ((wallet.availableBalance ?? 0) / wallet.totalBalance) * 100
                          : 0}
                        className="h-2"
                      />
                    </div>
                    <Button className="w-full" disabled={(wallet?.availableBalance ?? 0) <= 0}>Solicitar Saque</Button>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            <TabsContent value="albums" className="w-full max-w-full min-w-0 overflow-x-hidden space-y-6">
              <div className="grid w-full max-w-full min-w-0 auto-rows-[1fr] grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {rootAlbumsForList.map((album) => {
                  const albumWallet = (wallet?.albums ?? []).find((a) => a.albumId === album.id)
                  const isFolderRoot = Boolean(album.allowsSubalbums)
                  const subCount = album.subalbumCount ?? 0
                  return (
                    <Card
                      key={album.id}
                      className="border-border bg-card flex h-full min-h-0 min-w-0 w-full max-w-full flex-col gap-0 overflow-hidden shadow-sm"
                    >
                      <div className="relative h-36 w-full shrink-0 overflow-hidden rounded-t-lg bg-secondary sm:h-40">
                        <AlbumCoverMedia
                          src={album.coverImage || ALBUM_DEFAULT_COVER_IMAGE}
                          alt={album.name}
                          imageClassName="object-cover"
                          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                        />
                        <div className="absolute inset-0 bg-linear-to-t from-background/80 to-transparent" />
                        <Badge className="absolute right-2 top-2 bg-brand text-white">
                          {isFolderRoot
                            ? `${subCount} ${subCount === 1 ? "pasta" : "pastas"}`
                            : `${album.totalPhotos} fotos`}
                        </Badge>
                      </div>
                      <CardContent className="flex min-h-0 flex-1 flex-col p-4">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-semibold line-clamp-1">{album.name}</h3>
                          {album.allowsSubalbums ? (
                            <Badge variant="outline" className="text-xs">
                              Pasta
                            </Badge>
                          ) : null}
                        </div>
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
                        <div className="mt-auto flex w-full min-w-0 flex-col gap-3 pt-4">
                          <div className="grid w-full min-w-0 grid-cols-2 gap-2 sm:grid-cols-4">
                            <Button variant="outline" size="sm" className="min-w-0 w-full bg-transparent px-1 cursor-pointer" asChild>
                              <Link href={`/album/${album.id}`} className="flex items-center justify-center gap-1">
                                <ArrowUpRight className="h-4 w-4 shrink-0" />
                                Ver
                              </Link>
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              className="min-w-0 w-full bg-transparent px-1 cursor-pointer"
                              onClick={() => setEditingAlbum(album)}
                            >
                              <Pencil className="h-4 w-4 shrink-0" />
                              Editar
                            </Button>
                            {isFolderRoot ? (
                              <Button
                                variant="outline"
                                size="sm"
                                className="min-w-0 w-full bg-transparent px-1 shrink-0 cursor-not-allowed opacity-60"
                                disabled
                                title="Envie fotos apenas dentro de uma pasta"
                              >
                                <Upload className="h-4 w-4 shrink-0" />
                                Enviar
                              </Button>
                            ) : (
                              <Button
                                variant="outline"
                                size="sm"
                                className="min-w-0 w-full bg-transparent px-1 cursor-pointer"
                                onClick={() => setUploadAlbumId(album.id)}
                              >
                                <Upload className="h-4 w-4 shrink-0" />
                                Enviar
                              </Button>
                            )}
                            <Button
                              variant="outline"
                              size="sm"
                              className="min-w-0 w-full bg-transparent px-1 cursor-pointer hover:bg-destructive/10 hover:text-destructive"
                              onClick={() => setAlbumToDelete(album)}
                            >
                              <Trash2 className="h-4 w-4 shrink-0" />
                              Excluir
                            </Button>
                          </div>
                          {isFolderRoot ? (
                            <Button
                              variant="secondary"
                              size="sm"
                              className="w-full shrink-0"
                              onClick={() => setParentForSubalbum({ id: album.id, name: album.name })}
                            >
                              <FolderPlus className="mr-2 h-4 w-4" />
                              Nova pasta
                            </Button>
                          ) : (
                            <div className="h-9 shrink-0 sm:h-10" aria-hidden />
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  )
                })}
              </div>
            </TabsContent>

            {/* Confirmação de exclusão de álbum */}
            <ConfirmDialog
              open={!!albumToDelete}
              onOpenChange={(open) => !open && setAlbumToDelete(null)}
              title="Excluir álbum"
              description={
                albumToDelete
                  ? `Tem certeza que deseja excluir o álbum "${albumToDelete.name}"?${
                      (albumToDelete.subalbumCount ?? 0) > 0
                        ? (albumToDelete.subalbumCount ?? 0) === 1
                          ? " A pasta interna também será excluída."
                          : ` As ${albumToDelete.subalbumCount} pastas também serão excluídas.`
                        : ""
                    } Esta ação não pode ser desfeita.`
                  : ""
              }
              confirmText="Excluir"
              cancelText="Cancelar"
              variant="destructive"
              onConfirm={handleConfirmDeleteAlbum}
            />

            <TabsContent value="settings" className="w-full max-w-full min-w-0 overflow-x-hidden space-y-6">
              <Card className="border-border bg-card w-full max-w-full min-w-0">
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
                          <Sparkles className="h-4 w-4 text-brand" />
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

            <TabsContent value="wallet" className="w-full max-w-full min-w-0 overflow-x-hidden space-y-6">
              <Card className="border-border bg-card w-full max-w-full min-w-0">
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
                      {(wallet?.albums ?? []).length === 0 && !statsLoading && (
                        <TableRow className="border-border">
                          <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
                            Nenhum álbum com vendas ainda
                          </TableCell>
                        </TableRow>
                      )}
                      {(wallet?.albums ?? []).map((albumBalance) => (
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
                                  <div className="rounded-lg bg-brand/10 p-4">
                                    <p className="text-sm text-muted-foreground">Disponivel para saque</p>
                                    <p className="text-2xl font-bold text-brand">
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
                    <p className="text-sm text-muted-foreground">Saldo total disponível</p>
                    <p className="text-3xl font-bold text-brand">
                      {formatCurrency(wallet?.availableBalance ?? 0)}
                    </p>
                  </div>
                  <Button size="lg" disabled={(wallet?.availableBalance ?? 0) <= 0}>
                    <WalletIcon className="h-4 w-4" />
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

        <AlbumFormDialog
          open={!!parentForSubalbum}
          onOpenChange={(open) => !open && setParentForSubalbum(null)}
          parentForSubalbum={parentForSubalbum}
          onSuccess={(alb) => {
            handleAlbumSuccess(alb)
            setParentForSubalbum(null)
          }}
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
                  await loadAlbums()
                  await loadDashboardData()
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
