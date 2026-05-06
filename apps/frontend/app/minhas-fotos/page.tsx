"use client"

import { useState, useMemo, useEffect, useCallback } from "react"
import Link from "next/link"
import { Header } from "@/components/header"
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
} from "@/components/ui/select"
import { Search, Download, ImageIcon, Calendar, Filter, Loader2, ShoppingBag, Package } from "lucide-react"
import {
  fetchPurchasedPhotos,
  downloadPhoto,
  downloadPhotosAsGalleryFiles,
  getAccessToken,
} from "@/lib/api"
import {
  cancelGroupCheckoutSession,
  createCheckoutIdentityTokenApi,
  fetchMyGroupSessions,
  getStoredCheckoutIdentityToken,
  storeCheckoutIdentityToken,
  type GroupSessionListItem,
} from "@/lib/api/checkout"
import { getSiteUrl } from "@/lib/site-url"
import { albumAllowsPublicAlbumSharePage } from "@/lib/utils"
import { toast } from "@/lib/utils/toast"
import { useAuth } from "@/lib/contexts/auth-context"
import { isValidCpfOrCnpjDigits } from "@/lib/br-documents"
import type { Photo, Album } from "@/lib/types"
import { Suspense } from "react"
import Loading from "./loading"

/** Hoje só há fluxo digital; `entregas` reserva UI e ramos para envio físico futuro (sem dados ainda). */
type PurchaseTypeFilter = "all" | "compras" | "entregas"
type StatusFilter = "all" | "concluidas" | "pendentes" | "canceladas"

const TIPO_COMPRA_LABEL: Record<PurchaseTypeFilter, string> = {
  all: "Todos (digitais hoje)",
  compras: "Fotos digitais",
  entregas: "Entregas físicas (em breve)",
}

const STATUS_FILTRO_LABEL: Record<StatusFilter, string> = {
  all: "Todos os status",
  concluidas: "Concluídas",
  pendentes: "Pendentes",
  canceladas: "Canceladas",
}

function isValidEmail(s: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.trim())
}

function onlyDigits(s: string): string {
  return s.replace(/\D/g, "")
}

function maskCpfCnpjInput(raw: string): string {
  const d = onlyDigits(raw).slice(0, 14)
  if (d.length <= 11) {
    if (d.length <= 3) return d
    if (d.length <= 6) return `${d.slice(0, 3)}.${d.slice(3)}`
    if (d.length <= 9) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}`
    return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`
  }
  if (d.length <= 12) return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8)}`
  return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}`
}

export default function MyPhotosPage() {
  const { isLoading: authLoading, isAuthenticated } = useAuth()
  const [searchQuery, setSearchQuery] = useState("")
  const [selectedAlbum, setSelectedAlbum] = useState<string>("all")
  const [tipoCompra, setTipoCompra] = useState<PurchaseTypeFilter>("all")
  const [statusFiltro, setStatusFiltro] = useState<StatusFilter>("all")
  const [viewingPhoto, setViewingPhoto] = useState<Photo | null>(null)
  const [purchasedPhotos, setPurchasedPhotos] = useState<{ photo: Photo; album: Album }[]>([])
  const [albums, setAlbums] = useState<Album[]>([])
  const [isLoadingPurchased, setIsLoadingPurchased] = useState(true)
  const [isDownloadingAll, setIsDownloadingAll] = useState(false)
  const [groupSessions, setGroupSessions] = useState<GroupSessionListItem[]>([])
  const [loadingSessions, setLoadingSessions] = useState(false)
  const [recoveryEmail, setRecoveryEmail] = useState("")
  const [recoveryDoc, setRecoveryDoc] = useState("")
  const [recoveryBusy, setRecoveryBusy] = useState(false)
  const [identityRefresh, setIdentityRefresh] = useState(0)

  const loadGroupSessions = useCallback(async () => {
    const token = getStoredCheckoutIdentityToken()
    if (!isAuthenticated && !token) {
      setGroupSessions([])
      return
    }
    setLoadingSessions(true)
    try {
      const rows = await fetchMyGroupSessions(getAccessToken(), token)
      setGroupSessions(rows)
    } catch {
      setGroupSessions([])
    } finally {
      setLoadingSessions(false)
    }
  }, [isAuthenticated])

  useEffect(() => {
    if (authLoading) return
    void loadGroupSessions()
  }, [authLoading, loadGroupSessions, identityRefresh])

  useEffect(() => {
    async function loadPurchasedPhotos() {
      if (!isAuthenticated) {
        setPurchasedPhotos([])
        setAlbums([])
        setIsLoadingPurchased(false)
        return
      }
      try {
        setIsLoadingPurchased(true)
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
        setIsLoadingPurchased(false)
      }
    }
    if (!authLoading) void loadPurchasedPhotos()
  }, [isAuthenticated, authLoading])

  const pendingSessions = useMemo(
    () => groupSessions.filter((s) => s.status === "PENDING"),
    [groupSessions],
  )
  const canceledSessions = useMemo(
    () => groupSessions.filter((s) => s.status === "CANCELED"),
    [groupSessions],
  )

  const isDigitalTipo = tipoCompra === "all" || tipoCompra === "compras"

  const showComprasGrid =
    isDigitalTipo &&
    (statusFiltro === "all" || statusFiltro === "concluidas") &&
    isAuthenticated

  const showPendings =
    isDigitalTipo && (statusFiltro === "all" || statusFiltro === "pendentes")

  const showCanceled =
    isDigitalTipo && (statusFiltro === "all" || statusFiltro === "canceladas")

  const filteredPhotos = useMemo(() => {
    return purchasedPhotos.filter((item) => {
      const matchesSearch = item.album.name.toLowerCase().includes(searchQuery.toLowerCase())
      const matchesAlbum = selectedAlbum === "all" || item.album.id === selectedAlbum
      return matchesSearch && matchesAlbum
    })
  }, [purchasedPhotos, searchQuery, selectedAlbum])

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

  const handleRecoverySubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const em = recoveryEmail.trim()
    const doc = onlyDigits(recoveryDoc)
    if (!isValidEmail(em)) {
      toast.error("Email inválido")
      return
    }
    if (!isValidCpfOrCnpjDigits(doc)) {
      toast.error("CPF ou CNPJ inválido")
      return
    }
    setRecoveryBusy(true)
    try {
      const { identity_token } = await createCheckoutIdentityTokenApi({ email: em, payer_document: doc })
      storeCheckoutIdentityToken(identity_token)
      setIdentityRefresh((n) => n + 1)
      toast.success("Identidade confirmada", {
        description: "Compras pendentes atualizadas abaixo.",
      })
    } catch (err) {
      toast.error("Não foi possível validar", {
        description: err instanceof Error ? err.message : "Tente novamente.",
      })
    } finally {
      setRecoveryBusy(false)
    }
  }

  const handleCancelSession = async (id: string) => {
    try {
      await cancelGroupCheckoutSession(id, getAccessToken(), getStoredCheckoutIdentityToken())
      toast.success("Compra cancelada")
      setIdentityRefresh((n) => n + 1)
    } catch (err) {
      toast.error("Não foi possível cancelar", {
        description: err instanceof Error ? err.message : "Tente novamente.",
      })
    }
  }

  if (authLoading) {
    return (
      <div className="flex min-h-screen flex-col bg-background">
        <Header />
        <div className="flex flex-1 items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-brand" />
        </div>
      </div>
    )
  }

  const pageLoading = isAuthenticated && isLoadingPurchased

  return (
    <div className="flex flex-col min-h-screen bg-background">
      <Header />

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-8">
          <h1 className="text-2xl font-bold sm:text-3xl">Minhas Fotos</h1>
          <p className="mt-1 text-muted-foreground">
            Fotos digitais para download: compras concluídas, pendentes e histórico. Entregas físicas poderão ser
            acrescentadas no futuro (há um filtro «em breve» só informativo).
          </p>
        </div>

        {!isAuthenticated ? (
          <Card className="mb-8 border-border bg-card">
            <CardContent className="space-y-4 p-4 sm:p-6">
              <p className="text-sm text-muted-foreground">
                <Link href="/login" className="font-medium text-brand underline-offset-4 hover:underline">
                  Inicie sessão
                </Link>{" "}
                para ver todas as fotos já compradas. Se abandonou um checkout, use o mesmo email e CPF/CNPJ do
                pagamento para ver a compra pendente e continuar.
              </p>
              <form onSubmit={(e) => void handleRecoverySubmit(e)} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <Input
                  type="email"
                  placeholder="Email do checkout"
                  value={recoveryEmail}
                  onChange={(e) => setRecoveryEmail(e.target.value)}
                  className="bg-secondary sm:col-span-2"
                />
                <Input
                  type="tel"
                  autoComplete="off"
                  placeholder="CPF ou CNPJ"
                  value={recoveryDoc}
                  onChange={(e) => setRecoveryDoc(maskCpfCnpjInput(e.target.value))}
                  className="bg-secondary font-mono sm:col-span-2 lg:col-span-1"
                />
                <Button type="submit" disabled={recoveryBusy} className="lg:col-span-1">
                  {recoveryBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Mostrar pendentes"}
                </Button>
              </form>
            </CardContent>
          </Card>
        ) : null}

        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
          <Select value={tipoCompra} onValueChange={(v) => setTipoCompra(v as PurchaseTypeFilter)}>
            <SelectTrigger className="w-full bg-secondary sm:w-56">
              <div className="flex min-w-0 flex-1 items-center gap-2">
                <ShoppingBag className="h-4 w-4 shrink-0" />
                <span className="truncate text-left">{TIPO_COMPRA_LABEL[tipoCompra]}</span>
              </div>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos (digitais hoje)</SelectItem>
              <SelectItem value="compras">Fotos digitais</SelectItem>
              <SelectItem value="entregas">Entregas físicas (em breve)</SelectItem>
            </SelectContent>
          </Select>
          <Select value={statusFiltro} onValueChange={(v) => setStatusFiltro(v as StatusFilter)}>
            <SelectTrigger className="w-full bg-secondary sm:w-56">
              <div className="flex min-w-0 flex-1 items-center gap-2">
                <Package className="h-4 w-4 shrink-0" />
                <span className="truncate text-left">{STATUS_FILTRO_LABEL[statusFiltro]}</span>
              </div>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os status</SelectItem>
              <SelectItem value="concluidas">Concluídas</SelectItem>
              <SelectItem value="pendentes">Pendentes</SelectItem>
              <SelectItem value="canceladas">Canceladas</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {tipoCompra === "entregas" ? (
          <div className="mb-10 rounded-lg border border-dashed border-border bg-muted/30 p-6 text-center text-sm text-muted-foreground">
            <p className="font-medium text-foreground">Entregas físicas ainda não estão activas</p>
            <p className="mt-2">
              O site trabalha hoje só com <strong className="text-foreground">downloads digitais</strong>. Se no futuro
              quiser oferecer envio de impressões ou álbuns, este filtro passará a listar pedidos e estados de entrega —
              a estrutura de tipos no código já está preparada para esse passo.
            </p>
          </div>
        ) : null}

        {showPendings ? (
          <section className="mb-10">
            <h2 className="mb-3 text-lg font-semibold">Compras pendentes</h2>
            {loadingSessions ? (
              <div className="flex justify-center py-8">
                <Loader2 className="h-7 w-7 animate-spin text-brand" />
              </div>
            ) : pendingSessions.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Nenhuma compra pendente. Ao preencher email e documento no checkout, o rascunho aparece aqui
                automaticamente.
              </p>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                {pendingSessions.map((s) => (
                  <Card key={s.id} className="border-border bg-card">
                    <CardContent className="space-y-3 p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-medium">
                            {s.item_count} foto{s.item_count !== 1 ? "s" : ""} ·{" "}
                            {s.album_ids.length} álbum{s.album_ids.length !== 1 ? "s" : ""}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {new Date(s.created_at).toLocaleString("pt-BR")} ·{" "}
                            {s.has_open_payment ? "Pagamento iniciado" : "Rascunho"}
                          </p>
                        </div>
                        <Badge variant="secondary">Pendente</Badge>
                      </div>
                      <p className="text-lg font-semibold text-brand">
                        R$ {Number(s.expected_total).toFixed(2)}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <Button type="button" size="sm" asChild>
                          <Link href={`/pagamento?resume=${encodeURIComponent(s.id)}`}>Pagar</Link>
                        </Button>
                        {!s.has_open_payment ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => void handleCancelSession(s.id)}
                          >
                            Cancelar
                          </Button>
                        ) : null}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </section>
        ) : null}

        {showCanceled ? (
          <section className="mb-10">
            <h2 className="mb-3 text-lg font-semibold">Canceladas</h2>
            {loadingSessions ? null : canceledSessions.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nenhuma compra cancelada.</p>
            ) : (
              <ul className="space-y-2 text-sm text-muted-foreground">
                {canceledSessions.map((s) => (
                  <li key={s.id} className="flex justify-between rounded-md border border-border px-3 py-2">
                    <span>
                      {s.item_count} foto(s) — R$ {Number(s.expected_total).toFixed(2)}
                    </span>
                    <Badge variant="outline">Cancelada</Badge>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ) : null}

        {showComprasGrid ? (
          <>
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
                      disabled={pageLoading || purchasedPhotos.length === 0 || isDownloadingAll}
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
                  <div className="flex min-w-0 flex-1 items-center gap-2">
                    <Filter className="h-4 w-4 shrink-0" />
                    <span className="truncate text-left">
                      {selectedAlbum === "all"
                        ? "Todos os álbuns"
                        : albums.find((a) => a.id === selectedAlbum)?.name ?? "Álbum"}
                    </span>
                  </div>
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

            {pageLoading ? (
              <div className="flex justify-center py-16">
                <Loader2 className="h-8 w-8 animate-spin text-brand" />
              </div>
            ) : purchasedPhotos.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-center">
                <div className="rounded-full bg-secondary p-4">
                  <ImageIcon className="h-8 w-8 text-muted-foreground" />
                </div>
                <h3 className="mt-4 font-medium">Nenhuma foto comprada ainda</h3>
                <p className="mt-1 text-sm text-muted-foreground">Explore os álbuns e compre suas primeiras fotos</p>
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
                <p className="mt-1 text-sm text-muted-foreground">Tente ajustar sua busca ou filtros</p>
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
          </>
        ) : null}

        {!isAuthenticated && statusFiltro === "concluidas" ? (
          <p className="mt-6 text-center text-sm text-muted-foreground">
            Para ver fotos já liberadas (compras concluídas),{" "}
            <Link href="/login" className="text-brand underline-offset-4 hover:underline">
              inicie sessão
            </Link>
            .
          </p>
        ) : null}
      </main>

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
  )
}
