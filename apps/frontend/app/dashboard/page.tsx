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
import { fetchEvents, createEvent, updateEvent, getCurrentUser, updateMySlug } from "@/lib/api"
import type { Event, DashboardStats, RecentSale, Wallet, EventBalance } from "@/lib/types"
import { useAuth } from "@/lib/contexts/auth-context"
import { EVENT_CATEGORIES } from "@/lib/event-categories"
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
  const [selectedEventForWithdraw, setSelectedEventForWithdraw] = useState<string | null>(null)
  const [photographerEvents, setPhotographerEvents] = useState<Event[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [slugInput, setSlugInput] = useState("")
  const [isSavingSlug, setIsSavingSlug] = useState(false)
  const [slugError, setSlugError] = useState<string | null>(null)
  const [isCreateEventOpen, setIsCreateEventOpen] = useState(false)
  const [isCreatingEvent, setIsCreatingEvent] = useState(false)
  const [createEventError, setCreateEventError] = useState<string | null>(null)
  const [uploadEventId, setUploadEventId] = useState<string | null>(null)
  const [editingEvent, setEditingEvent] = useState<Event | null>(null)
  const [isUpdatingEvent, setIsUpdatingEvent] = useState(false)
  const [updateEventError, setUpdateEventError] = useState<string | null>(null)
  
  // Form state
  const [eventName, setEventName] = useState("")
  const [eventDate, setEventDate] = useState("")
  const [eventLocation, setEventLocation] = useState("")
  const [eventCoverImage, setEventCoverImage] = useState("")
  const [eventCategory, setEventCategory] = useState<string>("outros")
  const [eventPricePerPhoto, setEventPricePerPhoto] = useState("")
  const [eventAllowFreeDownload, setEventAllowFreeDownload] = useState(false)
  const [eventAllowProgressiveDiscount, setEventAllowProgressiveDiscount] = useState(false)
  
  // TODO: Implementar endpoints para stats e wallet
  const recentSales: RecentSale[] = []
  const stats: DashboardStats = {
    totalEvents: photographerEvents.length,
    totalPhotos: 0,
    totalSales: 0,
    totalRevenue: 0,
    pendingWithdrawal: 0,
    recentSales,
  }
  const walletEvents: EventBalance[] = []
  const wallet: Wallet = {
    photographerId: "",
    totalBalance: 0,
    availableBalance: 0,
    pendingBalance: 0,
    events: walletEvents,
  }

  const loadEvents = async () => {
    try {
      setIsLoading(true)
      const events = await fetchEvents()
      // TODO: Filtrar apenas eventos do fotógrafo logado
      setPhotographerEvents(events)
    } catch (error) {
      console.error("Error loading events:", error)
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    loadEvents()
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

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsCreatingEvent(true)
    setCreateEventError(null)

    try {
      const newEvent = await createEvent({
        name: eventName,
        date: new Date(eventDate).toISOString(),
        location: eventLocation || undefined,
        cover_image: eventCoverImage || undefined,
        category: eventCategory,
        price_per_photo: eventPricePerPhoto ? parseFloat(eventPricePerPhoto) : undefined,
        allow_free_download: eventAllowFreeDownload,
        allow_progressive_discount: eventAllowProgressiveDiscount,
        status: "PUBLISHED",
      })

      // Adicionar o novo evento à lista
      setPhotographerEvents([...photographerEvents, newEvent])
      
      toast.success("Evento criado com sucesso!", {
        description: `${newEvent.name} foi adicionado à sua lista de eventos.`,
      })
      
      // Limpar formulário e fechar modal
      setEventName("")
      setEventDate("")
      setEventLocation("")
      setEventCoverImage("")
      setEventCategory("outros")
      setEventPricePerPhoto("")
      setEventAllowFreeDownload(false)
      setEventAllowProgressiveDiscount(false)
      setIsCreateEventOpen(false)
    } catch (error) {
      console.error("Error creating event:", error)
      const errorMessage = error instanceof Error ? error.message : "Erro ao criar evento"
      setCreateEventError(errorMessage)
      toast.error("Erro ao criar evento", {
        description: errorMessage,
      })
    } finally {
      setIsCreatingEvent(false)
    }
  }

  const handleEditEvent = (event: Event) => {
    setEditingEvent(event)
    setEventName(event.name)
    setEventDate(new Date(event.date).toISOString().split('T')[0])
    setEventLocation(event.location || "")
    setEventCoverImage(event.coverImage || "")
      setEventCategory(event.category)
    setEventPricePerPhoto(event.pricePerPhoto.toString())
    setEventAllowFreeDownload(event.allowFreeDownload ?? false)
    setEventAllowProgressiveDiscount(event.allowProgressiveDiscount ?? false)
    setUpdateEventError(null)
  }

  const handleUpdateEvent = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingEvent) return

    setIsUpdatingEvent(true)
    setUpdateEventError(null)

    try {
      const updatedEvent = await updateEvent(editingEvent.id, {
        name: eventName,
        date: new Date(eventDate).toISOString(),
        location: eventLocation || undefined,
        cover_image: eventCoverImage || undefined,
        category: eventCategory,
        price_per_photo: eventPricePerPhoto ? parseFloat(eventPricePerPhoto) : undefined,
        allow_free_download: eventAllowFreeDownload,
        allow_progressive_discount: eventAllowProgressiveDiscount,
      })

      // Atualizar o evento na lista
      setPhotographerEvents(photographerEvents.map(e => e.id === updatedEvent.id ? updatedEvent : e))
      
      toast.success("Evento atualizado com sucesso!", {
        description: `As alterações em ${updatedEvent.name} foram salvas.`,
      })
      
      // Limpar formulário e fechar modal
      setEditingEvent(null)
      setEventName("")
      setEventDate("")
      setEventLocation("")
      setEventCoverImage("")
      setEventCategory("outros")
      setEventPricePerPhoto("")
      setEventAllowFreeDownload(false)
      setEventAllowProgressiveDiscount(false)
    } catch (error) {
      console.error("Error updating event:", error)
      const errorMessage = error instanceof Error ? error.message : "Erro ao atualizar evento"
      setUpdateEventError(errorMessage)
      toast.error("Erro ao atualizar evento", {
        description: errorMessage,
      })
    } finally {
      setIsUpdatingEvent(false)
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
              Gerencie seus eventos e acompanhe suas vendas
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm">
              <Settings className="mr-2 h-4 w-4" />
              Configuracoes
            </Button>
            <Button size="sm" onClick={() => setIsCreateEventOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Novo Evento
            </Button>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatsCard
            title="Total de Eventos"
            value={stats.totalEvents}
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
            <TabsTrigger value="events">Meus Eventos</TabsTrigger>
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
                  <CardDescription>Ultimas vendas dos seus eventos</CardDescription>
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
                            <p className="text-sm font-medium line-clamp-1">{sale.eventName}</p>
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

          {/* Events Tab */}
          <TabsContent value="events" className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {photographerEvents.map((event) => {
                const eventWallet = wallet.events.find((e) => e.eventId === event.id)
                return (
                  <Card key={event.id} className="border-border bg-card">
                    <div className="relative aspect-video overflow-hidden rounded-t-lg">
                      <Image
                        src={event.coverImage || "/placeholder.svg"}
                        alt={event.name}
                        fill
                        className="object-cover"
                        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                      />
                      <div className="absolute inset-0 bg-linear-to-t from-background/80 to-transparent" />
                      <Badge className="absolute right-2 top-2 bg-accent text-accent-foreground">
                        {event.totalPhotos} fotos
                      </Badge>
                    </div>
                    <CardContent className="p-4">
                      <h3 className="font-semibold line-clamp-1">{event.name}</h3>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {new Date(event.date).toLocaleDateString("pt-BR")} - {event.location}
                      </p>
                      {eventWallet && (
                        <div className="mt-4 space-y-2">
                          <div className="flex items-center justify-between text-sm">
                            <span className="text-muted-foreground">Vendas</span>
                            <span className="font-medium">
                              {formatCurrency(eventWallet.totalSales)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-sm">
                            <span className="flex items-center gap-1 text-muted-foreground">
                              <CheckCircle2 className="h-3 w-3 text-success" />
                              Disponivel
                            </span>
                            <span className="font-medium text-success">
                              {formatCurrency(eventWallet.availableAmount)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-sm">
                            <span className="flex items-center gap-1 text-muted-foreground">
                              <Clock className="h-3 w-3" />
                              Pendente
                            </span>
                            <span>{formatCurrency(eventWallet.pendingAmount)}</span>
                          </div>
                        </div>
                      )}
                      <div className="mt-4 flex gap-2">
                        <Button variant="outline" size="sm" className="flex-1 bg-transparent" asChild>
                          <Link href={`/evento/${event.id}`}>
                            <ArrowUpRight className="mr-1 h-4 w-4" />
                            Ver
                          </Link>
                        </Button>
                        <Button 
                          variant="outline" 
                          size="sm" 
                          className="flex-1 bg-transparent"
                          onClick={() => handleEditEvent(event)}
                        >
                          <Pencil className="mr-1 h-4 w-4" />
                          Editar
                        </Button>
                        <Button 
                          variant="outline" 
                          size="sm" 
                          className="flex-1 bg-transparent"
                          onClick={() => setUploadEventId(event.id)}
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
                <CardTitle>Saldo por Evento</CardTitle>
                <CardDescription>
                  Gerencie seus saques por evento. Cada saque e vinculado a um evento especifico.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow className="border-border">
                      <TableHead>Evento</TableHead>
                      <TableHead className="text-right">Total Vendido</TableHead>
                      <TableHead className="text-right">Disponivel</TableHead>
                      <TableHead className="text-right">Pendente</TableHead>
                      <TableHead className="text-right">Sacado</TableHead>
                      <TableHead className="text-right">Acao</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {wallet.events.map((eventBalance) => (
                      <TableRow key={eventBalance.eventId} className="border-border">
                        <TableCell className="font-medium">{eventBalance.eventName}</TableCell>
                        <TableCell className="text-right">
                          {formatCurrency(eventBalance.totalSales)}
                        </TableCell>
                        <TableCell className="text-right text-success">
                          {formatCurrency(eventBalance.availableAmount)}
                        </TableCell>
                        <TableCell className="text-right text-muted-foreground">
                          {formatCurrency(eventBalance.pendingAmount)}
                        </TableCell>
                        <TableCell className="text-right">
                          {formatCurrency(eventBalance.withdrawnAmount)}
                        </TableCell>
                        <TableCell className="text-right">
                          <Dialog>
                            <DialogTrigger
                              render={(props) => (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  disabled={eventBalance.availableAmount === 0}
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
                                  Saque do evento: {eventBalance.eventName}
                                </DialogDescription>
                              </DialogHeader>
                              <div className="space-y-4 py-4">
                                <div className="rounded-lg bg-accent/10 p-4">
                                  <p className="text-sm text-muted-foreground">Disponivel para saque</p>
                                  <p className="text-2xl font-bold text-accent">
                                    {formatCurrency(eventBalance.availableAmount)}
                                  </p>
                                </div>
                                <div className="space-y-2">
                                  <Label htmlFor="amount">Valor do saque</Label>
                                  <Input
                                    id="amount"
                                    type="number"
                                    placeholder="0,00"
                                    max={eventBalance.availableAmount}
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

      {/* Create Event Dialog */}
      <Dialog open={isCreateEventOpen} onOpenChange={setIsCreateEventOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Criar Novo Evento</DialogTitle>
            <DialogDescription>
              Preencha os dados do novo evento
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateEvent} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="eventName">Nome do Evento *</Label>
              <Input
                id="eventName"
                value={eventName}
                onChange={(e) => setEventName(e.target.value)}
                placeholder="Ex: Casamento João e Maria"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="eventDate">Data do Evento *</Label>
              <Input
                id="eventDate"
                type="datetime-local"
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="eventLocation">Localização</Label>
              <Input
                id="eventLocation"
                value={eventLocation}
                onChange={(e) => setEventLocation(e.target.value)}
                placeholder="Ex: São Paulo, SP"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="eventCoverImage">URL da Imagem de Capa</Label>
              <Input
                id="eventCoverImage"
                value={eventCoverImage}
                onChange={(e) => setEventCoverImage(e.target.value)}
                placeholder="https://..."
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="eventCategory">Categoria</Label>
                <Select value={eventCategory} onValueChange={(value: any) => setEventCategory(value)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {EVENT_CATEGORIES.map((c) => (
                      <SelectItem key={c.value} value={c.value}>
                        {c.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="eventPricePerPhoto">Preço por Foto (R$)</Label>
                <Input
                  id="eventPricePerPhoto"
                  type="number"
                  step="0.01"
                  min="0"
                  value={eventPricePerPhoto}
                  onChange={(e) => setEventPricePerPhoto(e.target.value)}
                  placeholder="0.00"
                />
              </div>
            </div>

            <div className="grid grid-cols-4 items-center gap-4">
              <Label className="text-right">Download Grátis</Label>
              <div className="col-span-3 flex items-center justify-between">
                <Label className="text-sm text-muted-foreground">Permitir download gratuito das fotos</Label>
                <Switch
                  checked={eventAllowFreeDownload}
                  onCheckedChange={setEventAllowFreeDownload}
                />
              </div>
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label className="text-right">Desconto progressivo</Label>
              <div className="col-span-3 flex items-center justify-between">
                <Label className="text-sm text-muted-foreground">≥2 fotos 5%, ≥5 10%, ≥10 20%</Label>
                <Switch
                  checked={eventAllowProgressiveDiscount}
                  onCheckedChange={setEventAllowProgressiveDiscount}
                />
              </div>
            </div>

            {createEventError && (
              <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
                {createEventError}
              </div>
            )}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsCreateEventOpen(false)}
                disabled={isCreatingEvent}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={isCreatingEvent}>
                {isCreatingEvent ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Criando...
                  </>
                ) : (
                  "Criar Evento"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Event Dialog */}
      <Dialog open={!!editingEvent} onOpenChange={(open) => !open && setEditingEvent(null)}>
        <DialogContent className="sm:max-w-[425px] border-border bg-card">
          <DialogHeader>
            <DialogTitle>Editar Evento</DialogTitle>
            <DialogDescription>
              Atualize as informações do evento.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleUpdateEvent} className="grid gap-4 py-4">
            {updateEventError && (
              <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
                {updateEventError}
              </div>
            )}
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="edit-name" className="text-right">
                Nome
              </Label>
              <Input
                id="edit-name"
                name="name"
                value={eventName}
                onChange={(e) => setEventName(e.target.value)}
                className="col-span-3"
                required
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="edit-date" className="text-right">
                Data
              </Label>
              <Input
                id="edit-date"
                name="date"
                type="date"
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className="col-span-3"
                required
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="edit-location" className="text-right">
                Localização
              </Label>
              <Input
                id="edit-location"
                name="location"
                value={eventLocation}
                onChange={(e) => setEventLocation(e.target.value)}
                className="col-span-3"
                required
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="edit-cover_image" className="text-right">
                URL Imagem
              </Label>
              <Input
                id="edit-cover_image"
                name="cover_image"
                value={eventCoverImage}
                onChange={(e) => setEventCoverImage(e.target.value)}
                className="col-span-3"
                placeholder="https://images.unsplash.com/..."
                required
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="edit-category" className="text-right">
                Categoria
              </Label>
              <Select
                name="category"
                value={eventCategory}
                onValueChange={(value) => setEventCategory(value as Event["category"])}
                required
              >
                <SelectTrigger className="col-span-3">
                  <SelectValue placeholder="Selecione uma categoria" />
                </SelectTrigger>
                <SelectContent>
                  {EVENT_CATEGORIES.map((c) => (
                    <SelectItem key={c.value} value={c.value}>
                      {c.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="edit-price_per_photo" className="text-right">
                Preço/Foto
              </Label>
              <Input
                id="edit-price_per_photo"
                name="price_per_photo"
                type="number"
                step="0.01"
                value={eventPricePerPhoto}
                onChange={(e) => setEventPricePerPhoto(e.target.value)}
                className="col-span-3"
                required
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label className="text-right">Download Grátis</Label>
              <div className="col-span-3 flex items-center justify-between">
                <Label className="text-sm text-muted-foreground">Permitir download gratuito das fotos</Label>
                <Switch
                  checked={eventAllowFreeDownload}
                  onCheckedChange={setEventAllowFreeDownload}
                />
              </div>
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label className="text-right">Desconto progressivo</Label>
              <div className="col-span-3 flex items-center justify-between">
                <Label className="text-sm text-muted-foreground">≥2 fotos 5%, ≥5 10%, ≥10 20%</Label>
                <Switch
                  checked={eventAllowProgressiveDiscount}
                  onCheckedChange={setEventAllowProgressiveDiscount}
                />
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingEvent(null)}
                disabled={isUpdatingEvent}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={isUpdatingEvent}>
                {isUpdatingEvent ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Atualizando...
                  </>
                ) : (
                  "Atualizar Evento"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Upload Photos Dialog */}
      <Dialog open={!!uploadEventId} onOpenChange={(open) => !open && setUploadEventId(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Enviar Fotos</DialogTitle>
            <DialogDescription>
              Selecione as fotos para enviar ao evento
            </DialogDescription>
          </DialogHeader>
          {uploadEventId && (
            <PhotoUpload
              eventId={uploadEventId}
              onUploadSuccess={async () => {
                setUploadEventId(null)
                // Recarregar eventos para atualizar contagem de fotos
                await loadEvents()
              }}
            />
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setUploadEventId(null)}>
              Fechar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      </div>
    </ProtectedRoute>
  )
}
