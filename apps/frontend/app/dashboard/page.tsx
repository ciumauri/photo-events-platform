"use client"

import { useState, useEffect, useMemo } from "react"
import Link from "next/link"
import { toast } from "@/lib/utils/toast"
import { PageHero } from "@/components/page-hero"
import { CardGridSkeleton } from "@/components/page-route-loading"
import { PageShell } from "@/components/page-shell"
import { PAGE_MAIN_CLASS, CARD_GRID_CLASS, CARD_COVER_SIZES } from "@/lib/page-layout"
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
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import {
  Calendar,
  ImageIcon,
  DollarSign,
  TrendingUp,
  Plus,
  Wallet as WalletIcon,
  Clock,
  CheckCircle2,
  Settings,
  MapPin,
  Globe,
  FolderPlus,
} from "lucide-react"
import {
  fetchMyAlbums,
  deleteAlbum,
  fetchDashboardStats,
  fetchDashboardWallet,
  updateMySlug,
  updatePayoutProfile,
  createWithdrawalRequest,
} from "@/lib/api"
import type { PayoutPixKeyType } from "@/lib/api/auth"
import { ALBUM_DEFAULT_COVER_IMAGE } from "@/lib/api/albums"
import { AlbumCoverMedia } from "@/components/album-cover-media"
import { fetchAlbumCategoryOptions, getCategoryLabel } from "@/lib/album-categories"
import type { Album, DashboardStats, RecentSale, Wallet, AlbumBalance, AlbumPerformance } from "@/lib/types"
import { useAuth } from "@/lib/contexts/auth-context"
import { Loader2 } from "lucide-react"
import { AlbumFormDialog } from "@/components/album-form-dialog"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { PhotographerBadgeSettings } from "@/components/photographer-badge-settings"
import { PhotographerAlbumCardFooter } from "@/components/photographer-album-card-footer"
import { compareByNameAsc, cn } from "@/lib/utils"

export default function DashboardPage() {
  const { user, refreshUser } = useAuth()
  const [photographerAlbums, setPhotographerAlbums] = useState<Album[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [slugInput, setSlugInput] = useState("")
  const [isSavingSlug, setIsSavingSlug] = useState(false)
  const [slugError, setSlugError] = useState<string | null>(null)
  const [isCreateAlbumOpen, setIsCreateAlbumOpen] = useState(false)
  const [editingAlbum, setEditingAlbum] = useState<Album | null>(null)
  const [albumToDelete, setAlbumToDelete] = useState<Album | null>(null)
  const [parentForSubalbum, setParentForSubalbum] = useState<{ id: string; name: string } | null>(null)
  const [stats, setStats] = useState<DashboardStats | null>(null)
  const [wallet, setWallet] = useState<Wallet | null>(null)
  const [statsLoading, setStatsLoading] = useState(true)

  const [payoutPixKey, setPayoutPixKey] = useState("")
  const [payoutPixType, setPayoutPixType] = useState("")
  const [payoutHolder, setPayoutHolder] = useState("")
  const [savingPayout, setSavingPayout] = useState(false)

  const [withdrawOpen, setWithdrawOpen] = useState(false)
  const [withdrawAlbum, setWithdrawAlbum] = useState<AlbumBalance | null>(null)
  const [selectedWithdrawAlbumId, setSelectedWithdrawAlbumId] = useState<string | null>(null)
  const [wAmount, setWAmount] = useState("")
  const [wPix, setWPix] = useState("")
  const [wPixType, setWPixType] = useState("")
  const [wHolder, setWHolder] = useState("")
  const [wSubmitting, setWSubmitting] = useState(false)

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
    fetchAlbumCategoryOptions().catch(() => {})
  }, [])

  useEffect(() => {
    if (user?.slug != null && user.slug !== "") setSlugInput(user.slug)
    else if (user?.email) setSlugInput(user.email.split("@")[0].toLowerCase().replace(/[^a-z0-9-]/g, "-"))
  }, [user?.slug, user?.email])

  useEffect(() => {
    if (!user) return
    setPayoutPixKey(user.payout_pix_key ?? "")
    setPayoutPixType(user.payout_pix_key_type ?? "")
    setPayoutHolder(user.payout_account_holder ?? "")
  }, [user?.payout_pix_key, user?.payout_pix_key_type, user?.payout_account_holder])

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

  const handleAlbumSuccess = (album?: Album) => {
    if (!album) {
      loadAlbums()
      loadDashboardData()
      return
    }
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
      .sort((a, b) => compareByNameAsc(a.name, b.name))
  }, [photographerAlbums])

  const selectedAlbumBalance = useMemo(
    () => (wallet?.albums ?? []).find((a) => a.albumId === selectedWithdrawAlbumId) ?? null,
    [wallet?.albums, selectedWithdrawAlbumId],
  )

  const albumsWithAvailableBalance = useMemo(
    () => (wallet?.albums ?? []).filter((a) => a.availableAmount > 0),
    [wallet?.albums],
  )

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

  const formatAlbumDate = (date: Date) => {
    return new Intl.DateTimeFormat("pt-BR", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    }).format(date)
  }

  const formatPercent = (value: number) =>
    new Intl.NumberFormat("pt-BR", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value)

  const albumStatusLabel = (status: AlbumPerformance["status"]) => {
    if (status === "published") return "Ativo"
    if (status === "archived") return "Arquivado"
    return "Rascunho"
  }

  const albumStatusClass = (status: AlbumPerformance["status"]) => {
    if (status === "published") return "text-success"
    if (status === "archived") return "text-muted-foreground"
    return "text-amber-600 dark:text-amber-400"
  }

  const openWithdrawDialog = (alb: AlbumBalance) => {
    setWithdrawAlbum(alb)
    const avail = alb.availableAmount
    setWAmount(avail > 0 ? String(avail) : "")
    setWPix(user?.payout_pix_key ?? "")
    setWPixType(user?.payout_pix_key_type ?? "")
    setWHolder(user?.payout_account_holder ?? "")
    setWithdrawOpen(true)
  }

  const openWithdrawForSelectedAlbum = () => {
    if (!selectedAlbumBalance) {
      toast.error("Selecione um álbum na tabela")
      return
    }
    if (selectedAlbumBalance.availableAmount <= 0) {
      toast.error("Este álbum não tem saldo disponível para saque")
      return
    }
    openWithdrawDialog(selectedAlbumBalance)
  }

  const handleSavePayout = async (e: React.FormEvent) => {
    e.preventDefault()
    setSavingPayout(true)
    try {
      await updatePayoutProfile({
        payout_pix_key: payoutPixKey.trim() || null,
        payout_pix_key_type: payoutPixType ? (payoutPixType as PayoutPixKeyType) : null,
        payout_account_holder: payoutHolder.trim() || null,
      })
      await refreshUser()
      toast.success("Dados PIX salvos")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao salvar")
    } finally {
      setSavingPayout(false)
    }
  }

  const handleWithdrawSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!withdrawAlbum) return
    const normalized = wAmount.replace(/\s/g, "").replace(",", ".")
    const amount = parseFloat(normalized)
    if (!Number.isFinite(amount) || amount <= 0) {
      toast.error("Informe um valor válido")
      return
    }
    if (amount > withdrawAlbum.availableAmount + 0.001) {
      toast.error("Valor acima do disponível neste álbum")
      return
    }
    setWSubmitting(true)
    try {
      await createWithdrawalRequest({
        album_id: withdrawAlbum.albumId,
        amount_brl: amount,
        pix_key: wPix.trim() || null,
        pix_key_type: wPixType ? (wPixType as PayoutPixKeyType) : null,
        account_holder: wHolder.trim() || null,
      })
      toast.success("Pedido de saque enviado", {
        description: "Confira seu email; a equipe também foi notificada.",
      })
      setWithdrawOpen(false)
      setWithdrawAlbum(null)
      await loadDashboardData()
      await refreshUser()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao solicitar saque")
    } finally {
      setWSubmitting(false)
    }
  }

  return (
    <ProtectedRoute allowedRoles={["PHOTOGRAPHER"]}>
      <PageShell>
        <PageHero
          size="standard"
          title={
            <>
              <span className="text-brand">Dashboard</span>
            </>
          }
          description="Gerencie seus álbuns e acompanhe suas vendas"
        />

        <main className={`${PAGE_MAIN_CLASS} overflow-x-hidden`}>
          <div className="mb-6 flex justify-center sm:justify-start">
            <Button size="sm" onClick={() => setIsCreateAlbumOpen(true)}>
              <Plus className="h-4 w-4" />
              Novo álbum
            </Button>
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
              title="Receita líquida"
              value={formatCurrency(stats?.totalRevenue ?? 0)}
              icon={DollarSign}
              description={
                stats?.pendingWithdrawal != null && stats.pendingWithdrawal > 0
                  ? `${formatCurrency(stats.pendingWithdrawal)} pendente`
                  : "Após comissão da plataforma"
              }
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
              <div className="grid w-full max-w-full min-w-0 gap-6 lg:grid-cols-3">
                {/* Desempenho dos álbuns */}
                <Card className="border-border bg-card lg:col-span-2">
                  <CardHeader>
                    <CardTitle>Desempenho dos álbuns</CardTitle>
                    <CardDescription>
                      Faturamento líquido, taxa de conversão (fotos vendidas ÷ fotos no álbum) e status de cada álbum.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="min-w-0">
                    {(stats?.albumPerformance ?? []).length === 0 && !statsLoading && (
                      <p className="text-sm text-muted-foreground">Nenhum álbum cadastrado ainda.</p>
                    )}
                    {(stats?.albumPerformance ?? []).length > 0 && (
                      <div className="overflow-x-auto -mx-1 px-1">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead className="min-w-[220px]">Álbum</TableHead>
                              <TableHead className="whitespace-nowrap">Data</TableHead>
                              <TableHead className="whitespace-nowrap text-right">Faturamento</TableHead>
                              <TableHead className="whitespace-nowrap text-right">Conversão</TableHead>
                              <TableHead className="whitespace-nowrap text-right">Vendidas</TableHead>
                              <TableHead className="whitespace-nowrap">Tipo</TableHead>
                              <TableHead className="whitespace-nowrap">Categoria</TableHead>
                              <TableHead className="whitespace-nowrap">Status</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {(stats?.albumPerformance ?? []).map((row) => (
                              <TableRow key={row.albumId}>
                                <TableCell className="min-w-[220px]">
                                  <Link
                                    href={`/album/${row.albumId}`}
                                    className="flex items-center gap-3 hover:opacity-90"
                                  >
                                    <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-md bg-secondary">
                                      <AlbumCoverMedia
                                        src={row.coverImageUrl || ALBUM_DEFAULT_COVER_IMAGE}
                                        alt={row.albumName}
                                        imageClassName="object-cover"
                                        sizes="40px"
                                      />
                                    </div>
                                    <div className="min-w-0">
                                      <p className="text-sm font-medium line-clamp-1">{row.albumName}</p>
                                      {row.location ? (
                                        <p className="flex items-center gap-1 text-xs text-muted-foreground line-clamp-1">
                                          <MapPin className="h-3 w-3 shrink-0" />
                                          {row.location}
                                        </p>
                                      ) : null}
                                    </div>
                                  </Link>
                                </TableCell>
                                <TableCell className="whitespace-nowrap text-sm text-muted-foreground">
                                  {formatAlbumDate(row.date)}
                                </TableCell>
                                <TableCell className="whitespace-nowrap text-right font-medium text-brand">
                                  {formatCurrency(row.revenue)}
                                </TableCell>
                                <TableCell className="whitespace-nowrap text-right text-sm">
                                  {formatPercent(row.conversionRate)}%
                                </TableCell>
                                <TableCell className="whitespace-nowrap text-right text-sm">
                                  {row.photosSold}
                                  <span className="text-muted-foreground"> / {row.totalPhotos}</span>
                                </TableCell>
                                <TableCell>
                                  <Badge variant={row.visibility === "public" ? "default" : "secondary"} className="text-xs">
                                    {row.visibility === "public" ? "Público" : "Privado"}
                                  </Badge>
                                </TableCell>
                                <TableCell>
                                  {row.category ? (
                                    <Badge variant="outline" className="text-xs">
                                      {getCategoryLabel(row.category)}
                                    </Badge>
                                  ) : (
                                    <span className="text-xs text-muted-foreground">—</span>
                                  )}
                                </TableCell>
                                <TableCell>
                                  <span className={cn("inline-flex items-center gap-1.5 text-xs font-medium", albumStatusClass(row.status))}>
                                    <span className={cn("h-2 w-2 rounded-full", row.status === "published" ? "bg-success" : row.status === "archived" ? "bg-muted-foreground" : "bg-amber-500")} />
                                    {albumStatusLabel(row.status)}
                                  </span>
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>
                    )}

                    {(stats?.recentSales ?? []).length > 0 && (
                      <div className="mt-6 border-t border-border pt-4">
                        <p className="mb-3 text-sm font-medium">Últimas vendas</p>
                        <div className="space-y-3">
                          {(stats?.recentSales ?? []).slice(0, 5).map((sale) => (
                            <div key={sale.id} className="flex items-center justify-between gap-3">
                              <div className="min-w-0">
                                <p className="text-sm font-medium line-clamp-1">{sale.albumName}</p>
                                <p className="text-xs text-muted-foreground">
                                  {formatDate(sale.date)}
                                  {sale.customerName ? ` · ${sale.customerName}` : ""}
                                </p>
                              </div>
                              <span className="shrink-0 text-sm font-medium text-brand">
                                +{formatCurrency(sale.amount)}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Wallet Summary — compacto */}
                <Card className="border-border bg-card lg:col-span-1">
                  <CardHeader className="pb-3">
                    <CardTitle className="flex items-center gap-2 text-base">
                      <WalletIcon className="h-4 w-4" />
                      Carteira
                    </CardTitle>
                    <CardDescription className="text-xs">
                      Saldo líquido após comissão da plataforma.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="space-y-3">
                      <div className="rounded-lg bg-brand/10 p-3">
                        <p className="text-xs text-muted-foreground">Disponível</p>
                        <p className="text-xl font-bold text-brand">
                          {formatCurrency(wallet?.availableBalance ?? 0)}
                        </p>
                      </div>
                      <div className="rounded-lg bg-secondary p-3">
                        <p className="text-xs text-muted-foreground">Pendente</p>
                        <p className="text-xl font-bold">
                          {formatCurrency(wallet?.pendingBalance ?? 0)}
                        </p>
                      </div>
                    </div>
                    <div>
                      <div className="mb-1.5 flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">Saldo total</span>
                        <span className="font-medium">{formatCurrency(wallet?.totalBalance ?? 0)}</span>
                      </div>
                      <Progress
                        value={wallet?.totalBalance && wallet.totalBalance > 0
                          ? ((wallet.availableBalance ?? 0) / wallet.totalBalance) * 100
                          : 0}
                        className="h-1.5"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="overview-withdraw-album" className="text-xs">
                        Álbum para saque
                      </Label>
                      <Select
                        value={selectedWithdrawAlbumId ?? "none"}
                        onValueChange={(v) =>
                          setSelectedWithdrawAlbumId(v === "none" ? null : String(v))
                        }
                      >
                        <SelectTrigger id="overview-withdraw-album" className="h-9 bg-secondary text-sm">
                          <span
                            className={cn(
                              "truncate text-left",
                              !selectedAlbumBalance && "text-muted-foreground",
                            )}
                          >
                            {selectedAlbumBalance
                              ? `${selectedAlbumBalance.albumName} — ${formatCurrency(selectedAlbumBalance.availableAmount)}`
                              : "Selecione um álbum"}
                          </span>
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">Selecione um álbum</SelectItem>
                          {albumsWithAvailableBalance.map((a) => (
                            <SelectItem key={a.albumId} value={a.albumId}>
                              {a.albumName} — {formatCurrency(a.availableAmount)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Button
                        type="button"
                        className="w-full"
                        size="sm"
                        disabled={
                          !selectedAlbumBalance || selectedAlbumBalance.availableAmount <= 0
                        }
                        onClick={openWithdrawForSelectedAlbum}
                      >
                        Solicitar Saque
                      </Button>
                      {albumsWithAvailableBalance.length === 0 && (
                        <p className="text-xs text-muted-foreground">
                          Nenhum álbum com saldo disponível.
                        </p>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            <TabsContent value="albums" className="w-full max-w-full min-w-0 overflow-x-hidden space-y-6">
              {isLoading ? (
                <CardGridSkeleton count={4} />
              ) : (
              <div className={CARD_GRID_CLASS}>
                {rootAlbumsForList.map((album) => {
                  const albumWallet = (wallet?.albums ?? []).find((a) => a.albumId === album.id)
                  const subCount = album.subalbumCount ?? 0
                  return (
                    <Card
                      key={album.id}
                      className="border-border bg-card flex h-full min-h-0 min-w-0 w-full max-w-full flex-col gap-0 overflow-hidden shadow-sm"
                    >
                      <div className="relative aspect-square w-full shrink-0 overflow-hidden rounded-t-lg bg-secondary">
                        <AlbumCoverMedia
                          src={album.coverImage || ALBUM_DEFAULT_COVER_IMAGE}
                          alt={album.name}
                          imageClassName="object-cover"
                          sizes={CARD_COVER_SIZES}
                        />
                        <div className="absolute inset-0 bg-linear-to-t from-background/80 to-transparent" />
                        <Badge className="absolute right-2 top-2 bg-brand text-white">
                          {subCount > 0
                            ? `${subCount} ${subCount === 1 ? "pasta" : "pastas"}`
                            : `${album.totalPhotos} fotos`}
                        </Badge>
                      </div>
                      <CardContent className="flex min-h-0 flex-1 flex-col p-4">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-semibold line-clamp-1">{album.name}</h3>
                          {subCount > 0 ? (
                            <Badge variant="outline" className="text-xs">
                              Com pastas
                            </Badge>
                          ) : null}
                          {!album.parentAlbumId && album.visibleInPublicList === false ? (
                            <Badge variant="secondary" className="text-xs">
                              Fora da lista pública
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
                        <div className="mt-auto flex w-full min-w-0 flex-col gap-3">
                          <PhotographerAlbumCardFooter
                            albumId={album.id}
                            albumName={album.name}
                            onEdit={() => setEditingAlbum(album)}
                            onDelete={() => setAlbumToDelete(album)}
                          />
                          <Button
                            variant="secondary"
                            size="sm"
                            className="w-full shrink-0"
                            onClick={() => setParentForSubalbum({ id: album.id, name: album.name })}
                          >
                            <FolderPlus className="mr-2 h-4 w-4" />
                            Adicionar pasta
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  )
                })}
              </div>
              )}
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

                    <PhotographerBadgeSettings />
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="wallet" className="w-full max-w-full min-w-0 overflow-x-hidden space-y-6">
              <Card className="border-border bg-card w-full max-w-full min-w-0">
                <CardHeader>
                  <CardTitle>Dados para receber PIX</CardTitle>
                  <CardDescription>
                    Cadastre a chave e o titular para repasses. Você pode usar outra chave só neste saque no formulário
                    abaixo.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleSavePayout} className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="payout-type">Tipo de chave</Label>
                      <Select
                        value={payoutPixType || "none"}
                        onValueChange={(v) => setPayoutPixType(v === "none" ? "" : String(v))}
                      >
                        <SelectTrigger id="payout-type" className="bg-secondary">
                          <SelectValue placeholder="Selecione" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">—</SelectItem>
                          <SelectItem value="email">E-mail</SelectItem>
                          <SelectItem value="cpf">CPF</SelectItem>
                          <SelectItem value="cnpj">CNPJ</SelectItem>
                          <SelectItem value="phone">Telefone</SelectItem>
                          <SelectItem value="random">Chave aleatória</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="payout-key">Chave PIX</Label>
                      <Input
                        id="payout-key"
                        value={payoutPixKey}
                        onChange={(e) => setPayoutPixKey(e.target.value)}
                        placeholder="Chave para receber"
                        className="bg-secondary font-mono text-sm"
                        autoComplete="off"
                      />
                    </div>
                    <div className="space-y-2 sm:col-span-2">
                      <Label htmlFor="payout-holder">Titular da conta (nome completo)</Label>
                      <Input
                        id="payout-holder"
                        value={payoutHolder}
                        onChange={(e) => setPayoutHolder(e.target.value)}
                        placeholder="Como no banco"
                        className="bg-secondary"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <Button type="submit" disabled={savingPayout}>
                        {savingPayout ? (
                          <>
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            Salvando...
                          </>
                        ) : (
                          "Salvar dados PIX"
                        )}
                      </Button>
                    </div>
                  </form>
                </CardContent>
              </Card>

              <Card className="border-border bg-card w-full max-w-full min-w-0">
                <CardHeader>
                  <CardTitle>Saldo por álbum</CardTitle>
                  <CardDescription>
                    Totais por álbum são líquidos para você (após comissão da plataforma). Selecione
                    um álbum na tabela e solicite o saque.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow className="border-border">
                        <TableHead>Álbum</TableHead>
                        <TableHead className="text-right">Total vendido</TableHead>
                        <TableHead className="text-right">Disponível</TableHead>
                        <TableHead className="text-right">Pendente</TableHead>
                        <TableHead className="text-right">Sacado</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {(wallet?.albums ?? []).length === 0 && !statsLoading && (
                        <TableRow className="border-border">
                          <TableCell colSpan={5} className="text-center text-muted-foreground py-8">
                            Nenhum álbum com vendas ainda
                          </TableCell>
                        </TableRow>
                      )}
                      {(wallet?.albums ?? []).map((albumBalance) => {
                        const isSelected = selectedWithdrawAlbumId === albumBalance.albumId
                        return (
                        <TableRow
                          key={albumBalance.albumId}
                          className={cn(
                            "border-border cursor-pointer transition-colors",
                            isSelected && "bg-brand/10 hover:bg-brand/15",
                          )}
                          onClick={() => setSelectedWithdrawAlbumId(albumBalance.albumId)}
                          aria-selected={isSelected}
                        >
                          <TableCell className="font-medium">
                            <span className="flex items-center gap-2">
                              <span
                                className={cn(
                                  "inline-flex h-4 w-4 shrink-0 rounded-full border-2",
                                  isSelected
                                    ? "border-brand bg-brand"
                                    : "border-muted-foreground/40 bg-transparent",
                                )}
                                aria-hidden
                              />
                              {albumBalance.albumName}
                            </span>
                          </TableCell>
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
                        </TableRow>
                        )
                      })}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>

              <Card className="border-border bg-card">
                <CardContent className="flex flex-col items-stretch justify-between gap-4 p-6 sm:flex-row sm:items-center">
                  <div>
                    {selectedAlbumBalance ? (
                      <>
                        <p className="text-sm text-muted-foreground">Álbum selecionado</p>
                        <p className="text-lg font-semibold">{selectedAlbumBalance.albumName}</p>
                        <p className="mt-1 text-sm text-muted-foreground">
                          Disponível neste álbum:{" "}
                          <span className="font-medium text-brand">
                            {formatCurrency(selectedAlbumBalance.availableAmount)}
                          </span>
                        </p>
                      </>
                    ) : (
                      <>
                        <p className="text-sm text-muted-foreground">Saldo total disponível</p>
                        <p className="text-3xl font-bold text-brand">
                          {formatCurrency(wallet?.availableBalance ?? 0)}
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          Selecione um álbum na tabela acima para solicitar saque.
                        </p>
                      </>
                    )}
                  </div>
                  <Button
                    size="lg"
                    className="shrink-0"
                    disabled={
                      !selectedAlbumBalance || selectedAlbumBalance.availableAmount <= 0
                    }
                    onClick={openWithdrawForSelectedAlbum}
                  >
                    <WalletIcon className="h-4 w-4" />
                    Solicitar Saque
                  </Button>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </main>

        <Dialog
          open={withdrawOpen}
          onOpenChange={(open) => {
            setWithdrawOpen(open)
            if (!open) setWithdrawAlbum(null)
          }}
        >
          <DialogContent className="border-border bg-card">
            <form onSubmit={handleWithdrawSubmit}>
              <DialogHeader>
                <DialogTitle>Solicitar saque</DialogTitle>
                <DialogDescription>
                  {withdrawAlbum ? `Álbum: ${withdrawAlbum.albumName}` : ""} — o pedido notifica a equipe por email com a
                  chave PIX indicada. Cadastre PIX na aba Carteira se ainda não fez.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                {withdrawAlbum ? (
                  <div className="rounded-lg bg-brand/10 p-4">
                    <p className="text-sm text-muted-foreground">Disponível para saque neste álbum</p>
                    <p className="text-2xl font-bold text-brand">
                      {formatCurrency(withdrawAlbum.availableAmount)}
                    </p>
                  </div>
                ) : null}
                <div className="space-y-2">
                  <Label htmlFor="w-amount">Valor do saque (BRL)</Label>
                  <Input
                    id="w-amount"
                    inputMode="decimal"
                    value={wAmount}
                    onChange={(e) => setWAmount(e.target.value)}
                    placeholder="0,00"
                    className="bg-secondary"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="w-pix-type">Tipo de chave (opcional)</Label>
                  <Select
                    value={wPixType || "none"}
                    onValueChange={(v) => setWPixType(v === "none" ? "" : String(v))}
                  >
                    <SelectTrigger id="w-pix-type" className="bg-secondary">
                      <SelectValue placeholder="Usar cadastro na Carteira" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Usar cadastro / omitir</SelectItem>
                      <SelectItem value="email">E-mail</SelectItem>
                      <SelectItem value="cpf">CPF</SelectItem>
                      <SelectItem value="cnpj">CNPJ</SelectItem>
                      <SelectItem value="phone">Telefone</SelectItem>
                      <SelectItem value="random">Chave aleatória</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="w-pix">Chave PIX (opcional)</Label>
                  <Input
                    id="w-pix"
                    value={wPix}
                    onChange={(e) => setWPix(e.target.value)}
                    placeholder="Se vazio, usa os dados salvos na aba Carteira"
                    className="bg-secondary font-mono text-sm"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="w-holder">Titular (opcional)</Label>
                  <Input
                    id="w-holder"
                    value={wHolder}
                    onChange={(e) => setWHolder(e.target.value)}
                    placeholder="Se vazio, usa o cadastro na aba Carteira"
                    className="bg-secondary"
                  />
                </div>
              </div>
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setWithdrawOpen(false)
                    setWithdrawAlbum(null)
                  }}
                >
                  Cancelar
                </Button>
                <Button type="submit" disabled={wSubmitting || !withdrawAlbum}>
                  {wSubmitting ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Enviando...
                    </>
                  ) : (
                    "Confirmar pedido"
                  )}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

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

      </PageShell>
    </ProtectedRoute>
  )
}
