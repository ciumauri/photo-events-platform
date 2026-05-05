"use client"

import { useState, useEffect, useCallback, useMemo, useRef, Suspense } from "react"
import { isValidCpfOrCnpjDigits } from "@/lib/br-documents"
import { useSearchParams, useRouter } from "next/navigation"
import { toast } from "@/lib/utils/toast"
import Link from "next/link"
import Image from "next/image"
import { Header } from "@/components/header"
import { PaymentMethods } from "@/components/payment-methods"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { ChevronLeft, CheckCircle2, Download, Share2, Loader2, Trash2 } from "lucide-react"
import {
  fetchAlbumById,
  fetchPhotosByAlbumId,
  createOrder,
  createGuestOrder,
  downloadPhoto,
  downloadPhotosAsGalleryFiles,
  createShareDownloadLink,
} from "@/lib/api"
import { getAccessToken, persistAuthSessionFromGuestCheckout } from "@/lib/api/auth"
import type { PhotoCheckoutSessionPollResult } from "@/lib/api/checkout"
import {
  getStoredCheckoutIdentityToken,
  resumeGroupCheckoutSession,
  storeCheckoutIdentityToken,
  upsertGroupCheckoutDraft,
} from "@/lib/api/checkout"
import { getSiteUrl } from "@/lib/site-url"
import { albumAllowsPublicAlbumSharePage } from "@/lib/utils"
import type { Photo, Album, CartItem } from "@/lib/types"
import { useAuth } from "@/lib/contexts/auth-context"
import { useCart } from "@/lib/contexts/cart-context"
import { computeCartTotals } from "@/lib/contexts/cart-context"

/** Marca na sessão do browser que este carrinho já foi pago (para mostrar ecrã de sucesso após refresh). */
const PAGAMENTO_OK_KEY = "registraae_pagamento_concluido"

function PaymentContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const { user, refreshUser } = useAuth()
  const { cart, removeFromCart, removeManyFromCart, replaceCart } = useCart()
  const [paymentComplete, setPaymentComplete] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [cartItems, setCartItems] = useState<{ photo: Photo; album: Album }[]>([])
  // Multi-álbum: o pagamento é 1x, e o backend divide em N pedidos.
  const [customerEmail, setCustomerEmail] = useState("")
  const [customerName, setCustomerName] = useState("")
  const [isProcessingPayment, setIsProcessingPayment] = useState(false)
  const [downloadingPhotoId, setDownloadingPhotoId] = useState<string | null>(null)
  const [isDownloadingAll, setIsDownloadingAll] = useState(false)
  const paymentSuccessToastShownRef = useRef(false)
  const [reuseCheckoutGroupSessionId, setReuseCheckoutGroupSessionId] = useState<string | null>(null)

  const cartItemsFromCart = useMemo(
    () => cart.map((i) => ({ photo: i.photo, album: i.album })),
    [cart],
  )

  const resumeId = searchParams.get("resume")

  useEffect(() => {
    if (!resumeId) return
    let cancelled = false
    void (async () => {
      setIsLoading(true)
      try {
        const token = getStoredCheckoutIdentityToken()
        const data = await resumeGroupCheckoutSession(resumeId, getAccessToken(), token)
        if (cancelled) return
        if (data.status === "CANCELED") {
          toast.error("Esta compra foi cancelada.")
          router.replace("/pagamento")
          return
        }
        const albumIds = [...new Set(data.items.map((i) => i.album_id))]
        const cartBuilt: CartItem[] = []
        for (const aid of albumIds) {
          const album = await fetchAlbumById(aid)
          if (!album) continue
          const photos = await fetchPhotosByAlbumId(aid, album.pricePerPhoto)
          for (const it of data.items.filter((x) => x.album_id === aid)) {
            const photo = photos.find((p) => p.id === it.photo_id)
            if (photo) {
              cartBuilt.push({
                photo: { ...photo, price: Number(it.price) },
                album,
              })
            }
          }
        }
        if (cartBuilt.length === 0) {
          toast.error("Não foi possível carregar as fotos desta compra.")
          router.replace("/pagamento")
          return
        }
        replaceCart(cartBuilt)
        setCustomerEmail(data.customer_email)
        setCustomerName(data.customer_name || "")
        setReuseCheckoutGroupSessionId(data.id)
        router.replace("/pagamento", { scroll: false })
      } catch (err) {
        if (!cancelled) {
          toast.error("Não foi possível retomar a compra", {
            description: err instanceof Error ? err.message : "Tente novamente.",
          })
          router.replace("/pagamento")
        }
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [resumeId, router, replaceCart])

  useEffect(() => {
    // Fonte de verdade: carrinho (persistido no localStorage). O query param é só fallback legado.
    if (cartItemsFromCart.length > 0) {
      setCartItems(cartItemsFromCart)
      setIsLoading(false)
      return
    }
    if (searchParams.get("resume")) {
      return
    }
    // Fallback legado: URL com items/album (ex.: links antigos)
    void (async () => {
      const itemIds = searchParams.get("items")?.split(",").filter(Boolean) || []
      const albumId = searchParams.get("album") || searchParams.get("event")
      if (itemIds.length === 0) {
        router.push("/")
        return
      }
      try {
        const album = albumId ? await fetchAlbumById(albumId) : null
        if (!album) {
          router.push("/")
          return
        }
        const photos = await fetchPhotosByAlbumId(albumId || "", album.pricePerPhoto)
        const items = itemIds
          .map((id) => {
            const photo = photos.find((p) => p.id === id)
            return photo ? { photo, album } : null
          })
          .filter(Boolean) as { photo: Photo; album: Album }[]
        setCartItems(items)
        try {
          const raw = typeof window !== "undefined" ? sessionStorage.getItem(PAGAMENTO_OK_KEY) : null
          if (raw && albumId) {
            const parsed = JSON.parse(raw) as { albumId: string; photoIds: string[]; at: number }
            const maxAge = 48 * 60 * 60 * 1000
            if (Date.now() - (parsed.at || 0) > maxAge) {
              sessionStorage.removeItem(PAGAMENTO_OK_KEY)
            } else if (
              parsed.albumId === albumId &&
              parsed.photoIds.length === items.length &&
              parsed.photoIds.every((id) => items.some((it) => it.photo.id === id))
            ) {
              setPaymentComplete(true)
            }
          }
        } catch {
          /* ignore */
        }
      } catch (error) {
        console.error("Error loading cart items:", error)
        router.push("/")
      } finally {
        setIsLoading(false)
      }
    })()
  }, [cartItemsFromCart, searchParams, router])

  const { subtotal, discount, total } = computeCartTotals(cartItems)

  const cartGroupsByAlbum = useMemo(() => {
    const byAlbum = new Map<
      string,
      {
        albumId: string
        albumName: string
        photographerName: string
        items: { photo: Photo; album: Album }[]
        subtotal: number
      }
    >()
    for (const it of cartItems) {
      const key = it.album.id
      const g = byAlbum.get(key) ?? {
        albumId: it.album.id,
        albumName: it.album.name,
        photographerName: it.album.photographerName || "",
        items: [],
        subtotal: 0,
      }
      g.items.push(it)
      g.subtotal += it.photo.price
      byAlbum.set(key, g)
    }
    return Array.from(byAlbum.values())
  }, [cartItems])

  const photoPurchaseForCheckout = useMemo(() => {
    const items = cartItems.map((item) => ({
      album_id: item.album.id,
      photo_id: item.photo.id,
      price: item.photo.price,
    }))
    if (items.length === 0) return undefined
    return { items }
  }, [cartItems])

  const handleRetentionMetaChange = useCallback(
    (meta: { email: string; name: string; documentDigits: string } | null) => {
      if (!meta || !photoPurchaseForCheckout?.items.length) return
      if (!isValidCpfOrCnpjDigits(meta.documentDigits)) return
      void (async () => {
        try {
          const res = await upsertGroupCheckoutDraft(
            {
              payer_email: meta.email,
              payer_document: meta.documentDigits,
              customer_name: meta.name,
              transaction_amount: total,
              photo_purchase_group: {
                items: photoPurchaseForCheckout.items,
                customer_name: meta.name,
              },
            },
            getAccessToken(),
          )
          storeCheckoutIdentityToken(res.identity_token)
          setReuseCheckoutGroupSessionId(res.checkout_group_session_id)
        } catch {
          /* retenção best-effort */
        }
      })()
    },
    [photoPurchaseForCheckout, total],
  )

  const handleCheckoutSessionFulfilled = useCallback(
    async (p: PhotoCheckoutSessionPollResult) => {
      if (paymentComplete) return
      if (p.status !== "FULFILLED" || (!p.order_id && (!p.order_ids || p.order_ids.length === 0))) return
      if (p.error) {
        toast.error("Não foi possível concluir a sessão automaticamente", {
          description: p.error,
        })
        return
      }
      const paidPhotoIds = cartItems.map((i) => i.photo.id)
      if (user) {
        removeManyFromCart(paidPhotoIds)
        if (cart.length - paidPhotoIds.length <= 0) setPaymentComplete(true)
        try {
          const albumId = (cartItems[0]?.album?.id || searchParams.get("album") || searchParams.get("event")) ?? ""
          const photoIds = paidPhotoIds.slice().sort()
          if (typeof window !== "undefined") {
            sessionStorage.setItem(PAGAMENTO_OK_KEY, JSON.stringify({ albumId, photoIds, at: Date.now() }))
          }
        } catch {
          /* ignore */
        }
        return
      }
      if (p.access_token && p.refresh_token && p.user) {
        persistAuthSessionFromGuestCheckout({
          access_token: p.access_token,
          refresh_token: p.refresh_token,
          user: p.user,
        })
        await refreshUser()
        removeManyFromCart(paidPhotoIds)
        if (cart.length - paidPhotoIds.length <= 0) setPaymentComplete(true)
        try {
          const albumId = (cartItems[0]?.album?.id || searchParams.get("album") || searchParams.get("event")) ?? ""
          const photoIds = paidPhotoIds.slice().sort()
          if (typeof window !== "undefined") {
            sessionStorage.setItem(PAGAMENTO_OK_KEY, JSON.stringify({ albumId, photoIds, at: Date.now() }))
          }
        } catch {
          /* ignore */
        }
        return
      }
      toast.error("Conclusão do pedido incompleta. Use «Concluir pedido» se já pagou.", { duration: 8000 })
    },
    [paymentComplete, user, cartItems, searchParams, refreshUser, removeManyFromCart, cart.length],
  )

  const handleRemoveItem = (photoId: string) => {
    removeFromCart(photoId)
    const newItems = cartItems.filter((i) => i.photo.id !== photoId)
    setCartItems(newItems)
    if (newItems.length === 0) {
      const albumId = cartItems[0]?.album?.id || searchParams.get("album") || searchParams.get("event")
      router.push(albumId ? `/album/${albumId}` : "/albuns")
      return
    }
  }

  const handlePaymentComplete = async (pay: {
    method: "pix" | "card"
    mercadoPagoPaymentId?: number
    stripePaymentIntentId?: string
  }) => {
    if (paymentComplete) {
      return
    }
    if (cartItems.length === 0) {
      toast.error("Nenhum item no carrinho")
      return
    }

    const albumId = cartItems[0]?.album?.id || searchParams.get("album") || searchParams.get("event")

    setIsProcessingPayment(true)

    try {
      const items = cartItems.map((item) => ({
        photo_id: item.photo.id,
        price: item.photo.price,
      }))

      const gatewayProof: {
        mercado_pago_payment_id?: number
        stripe_payment_intent_id?: string
      } = {}
      if (pay.mercadoPagoPaymentId != null) {
        gatewayProof.mercado_pago_payment_id = pay.mercadoPagoPaymentId
      }
      if (pay.stripePaymentIntentId) {
        gatewayProof.stripe_payment_intent_id = pay.stripePaymentIntentId
      }

      if (user) {
        // Usuário autenticado
        await createOrder({
          album_id: albumId!,
          items,
          payment_method: pay.method,
          ...gatewayProof,
        })
      } else {
        // Guest checkout
        if (!customerEmail) {
          toast.error("Por favor, informe seu email")
          setIsProcessingPayment(false)
          return
        }

        const guestRes = await createGuestOrder({
          album_id: albumId!,
          customer_email: customerEmail,
          customer_name: customerName || undefined,
          items,
          payment_method: pay.method,
          ...gatewayProof,
        })

        persistAuthSessionFromGuestCheckout(guestRes)
        await refreshUser()
      }

      const paidPhotoIds = cartItems.map((i) => i.photo.id)
      removeManyFromCart(paidPhotoIds)
      if (cart.length - paidPhotoIds.length <= 0) setPaymentComplete(true)
      try {
        const photoIds = paidPhotoIds.slice().sort()
        if (typeof window !== "undefined") {
          sessionStorage.setItem(
            PAGAMENTO_OK_KEY,
            JSON.stringify({ albumId: albumId || "", photoIds, at: Date.now() }),
          )
        }
      } catch {
        /* ignore */
      }
    } catch (error) {
      console.error("Error processing payment:", error)
      toast.error("Erro ao processar pagamento", {
        description: error instanceof Error ? error.message : "Tente novamente mais tarde.",
      })
    } finally {
      setIsProcessingPayment(false)
    }
  }

  /** Sessão JWT (login ou checkout convidado que acabou de gravar tokens). */
  const requireAuthForDownload = (): boolean => {
    if (!getAccessToken()) {
      toast.error("Sessão em falta", {
        description: "Recarregue a página ou inicie sessão com o e-mail da compra para voltar a descarregar.",
        duration: 6000,
      })
      return false
    }
    return true
  }

  const handleDownloadPhoto = async (photoId: string) => {
    if (!requireAuthForDownload()) return
    setDownloadingPhotoId(photoId)
    try {
      await downloadPhoto(photoId)
      toast.success("Download iniciado")
    } catch (err) {
      toast.error("Não foi possível baixar a foto", {
        description: err instanceof Error ? err.message : "Tente novamente.",
      })
    } finally {
      setDownloadingPhotoId(null)
    }
  }

  const handleDownloadAll = async () => {
    if (!requireAuthForDownload()) return
    setIsDownloadingAll(true)
    try {
      await downloadPhotosAsGalleryFiles(cartItems.map((item) => item.photo.id))
      toast.success("Download das fotos", {
        description:
          "No telemóvel pode abrir-se a partilha para guardar na galeria; em alternativa, cada foto descarrega em sequência.",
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

  const handleSharePhoto = async (item: { photo: Photo; album: Album }) => {
    const title = item.album.name
    let url: string
    let text: string
    if (albumAllowsPublicAlbumSharePage(item.album)) {
      url = `${getSiteUrl()}/album/${item.album.id}?foto=${item.photo.id}`
      text = `Foto em ${item.album.name}`
    } else {
      try {
        const res = await createShareDownloadLink([item.photo.id])
        url = `${getSiteUrl()}/partilha-fotos?t=${encodeURIComponent(res.token)}`
        const exp = new Date(res.expires_at)
        text = `Descarregue a foto original por este link. Expira em ${exp.toLocaleString("pt-PT")}.`
      } catch (err) {
        toast.error("Não foi possível gerar o link de partilha", {
          description: err instanceof Error ? err.message : "Tente novamente.",
        })
        return
      }
    }
    try {
      if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
        await navigator.share({ title, text, url })
        return
      }
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") return
    }
    try {
      await navigator.clipboard.writeText(url)
      toast.success("Link copiado", {
        description: albumAllowsPublicAlbumSharePage(item.album)
          ? "Cole onde quiser partilhar."
          : "Válido só por algumas horas; quem abrir obtém o ficheiro original.",
      })
    } catch {
      toast.error("Não foi possível copiar o link")
    }
  }

  useEffect(() => {
    if (!paymentComplete || cartItems.length === 0) return
    if (paymentSuccessToastShownRef.current) return
    paymentSuccessToastShownRef.current = true
    const n = cartItems.length
    toast.success("Pagamento confirmado!", {
      description:
        n === 1
          ? "A sua foto está disponível para descarregar abaixo. Se acabou de criar conta, verifique o email para definir a palavra-passe."
          : `As suas ${n} fotos estão disponíveis para descarregar abaixo. Se acabou de criar conta, verifique o email para definir a palavra-passe.`,
      duration: 5200,
      icon: <CheckCircle2 className="h-5 w-5 text-emerald-500" aria-hidden />,
    })
  }, [paymentComplete, cartItems.length])

  if (isLoading) {
    return (
      <div className="flex min-h-screen w-full min-w-0 items-center justify-center overflow-x-clip bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-brand" />
      </div>
    )
  }

  if (paymentComplete) {
    return (
      <div className="flex min-h-screen w-full min-w-0 flex-col overflow-x-clip bg-background">
        <Header />
        <main className="mx-auto w-full min-w-0 max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          <Card className="min-w-0 border-border bg-card">
            <CardHeader className="min-w-0 space-y-1">
              <CardTitle className="text-xl sm:text-2xl">Suas Fotos</CardTitle>
              <CardDescription>Descarregue ou compartilhe as fotos que acabou de comprar.</CardDescription>
            </CardHeader>
            <CardContent className="min-w-0">
              <div className="grid grid-cols-2 gap-2 sm:gap-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                {cartItems.map((item) => (
                  <div
                    key={item.photo.id}
                    className="relative flex min-w-0 flex-col overflow-hidden rounded-lg border border-border"
                  >
                    <div
                      className="relative aspect-square w-full bg-muted/30"
                      onContextMenu={(e) => e.preventDefault()}
                    >
                      <Image
                        src={item.photo.thumbnailUrl || "/placeholder.svg"}
                        alt="Foto comprada"
                        fill
                        className="object-cover"
                        sizes="(max-width: 640px) 42vw, (max-width: 768px) 30vw, (max-width: 1024px) 22vw, (max-width: 1280px) 18vw, 14vw"
                        onContextMenu={(e) => e.preventDefault()}
                        draggable={false}
                      />
                    </div>
                    <div className="flex min-w-0 flex-1 flex-col p-2 sm:p-3">
                      <p className="wrap-break-word text-xs font-medium leading-snug line-clamp-2 sm:text-sm">
                        {item.album.name}
                      </p>
                      <p
                        className="mt-0.5 truncate text-[10px] text-muted-foreground sm:text-xs"
                        title={item.photo.id}
                      >
                        Foto #{item.photo.id}
                      </p>
                      <div className="mt-2 grid min-w-0 grid-cols-2 gap-1.5 sm:mt-3 sm:gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          className="h-8 min-w-0 px-1.5 text-[11px] sm:h-9 sm:px-3 sm:text-sm"
                          disabled={downloadingPhotoId === item.photo.id || isDownloadingAll}
                          onClick={() => void handleDownloadPhoto(item.photo.id)}
                        >
                          {downloadingPhotoId === item.photo.id ? (
                            <Loader2 className="mr-0.5 h-3.5 w-3.5 shrink-0 animate-spin sm:mr-1 sm:h-4 sm:w-4" />
                          ) : (
                            <Download className="mr-0.5 h-3.5 w-3.5 shrink-0 sm:mr-1 sm:h-4 sm:w-4" />
                          )}
                          <span className="truncate">Baixar</span>
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-8 min-w-0 border-border px-1.5 text-[11px] sm:h-9 sm:px-3 sm:text-sm"
                          onClick={() => void handleSharePhoto(item)}
                        >
                          <Share2 className="mr-0.5 h-3.5 w-3.5 shrink-0 sm:mr-1 sm:h-4 sm:w-4" />
                          <span className="truncate">Compartilhar</span>
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <Separator className="my-5 sm:my-6" />

              <div className="flex flex-col gap-3 sm:flex-row">
                <Button
                  type="button"
                  className="flex-1"
                  disabled={isDownloadingAll}
                  onClick={() => void handleDownloadAll()}
                >
                  {isDownloadingAll ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Download className="mr-2 h-4 w-4" />
                  )}
                  Baixar Todas ({cartItems.length})
                </Button>
                <Button variant="outline" asChild className="flex-1 bg-transparent">
                  <Link href="/minhas-fotos">Ver Minhas Fotos</Link>
                </Button>
              </div>
            </CardContent>
          </Card>

          <div className="mt-6 text-center">
            <Link href="/albuns" className="text-sm text-muted-foreground hover:text-foreground">
              Voltar para álbuns
            </Link>
          </div>
        </main>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen w-full min-w-0 flex-col overflow-x-clip bg-background">
      <Header />

      <main className="mx-auto w-full min-w-0 max-w-5xl px-4 py-6 sm:px-6 lg:px-8">
        <Link
          href="/albuns"
          className="mb-6 inline-flex items-center text-sm text-muted-foreground hover:text-foreground"
        >
          <ChevronLeft className="mr-1 h-4 w-4" />
          Voltar
        </Link>

        <h1 className="mb-8 text-2xl font-bold sm:text-3xl">Finalizar Compra</h1>

        <div className="grid w-full min-w-0 gap-8 lg:grid-cols-5">
          {/* Payment Methods */}
          <div className="min-w-0 space-y-6 lg:col-span-3">
            <PaymentMethods
              total={total}
              isAuthenticated={!!user}
              authenticatedEmail={user?.email ?? ""}
              guestEmail={customerEmail}
              guestName={customerName}
              onGuestEmailChange={setCustomerEmail}
              onGuestNameChange={setCustomerName}
              onPaymentComplete={handlePaymentComplete}
              isProcessing={isProcessingPayment}
              photoPurchaseGroupDraft={photoPurchaseForCheckout}
              accessToken={getAccessToken()}
              onCheckoutSessionFulfilled={handleCheckoutSessionFulfilled}
              reuseCheckoutGroupSessionId={reuseCheckoutGroupSessionId}
              onRetentionMetaChange={handleRetentionMetaChange}
            />
          </div>

          {/* Order Summary */}
          <div className="min-w-0 lg:col-span-2">
            <Card className="sticky top-24 min-w-0 border-border bg-card lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto">
              <CardHeader>
                <CardTitle>Resumo do Pedido</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {cartGroupsByAlbum.map((g) => (
                  <div key={g.albumId} className="space-y-3">
                    <div className="flex items-baseline justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">{g.albumName}</p>
                        {g.photographerName ? (
                          <p className="truncate text-xs text-muted-foreground">por {g.photographerName}</p>
                        ) : null}
                        <p className="text-xs text-muted-foreground">
                          {g.items.length} foto{g.items.length !== 1 ? "s" : ""}
                        </p>
                      </div>
                      <p className="shrink-0 text-xs font-medium text-muted-foreground">
                        Subtotal: R$ {g.subtotal.toFixed(2)}
                      </p>
                    </div>

                    <div className="space-y-4">
                      {g.items.map((item) => (
                        <div
                          key={item.photo.id}
                          className="flex min-w-0 flex-wrap items-start gap-x-3 gap-y-2 sm:flex-nowrap"
                        >
                          <div
                            className="relative h-16 w-16 shrink-0 overflow-hidden rounded-md"
                            onContextMenu={(e) => e.preventDefault()}
                          >
                            <Image
                              src={item.photo.thumbnailUrl || "/placeholder.svg"}
                              alt="Foto"
                              fill
                              className="object-cover"
                              sizes="64px"
                              onContextMenu={(e) => e.preventDefault()}
                              draggable={false}
                            />
                          </div>
                          <div className="min-w-0 flex-1 basis-[min(100%,8rem)] sm:basis-auto">
                            <p className="truncate text-xs text-muted-foreground">Foto #{item.photo.id}</p>
                          </div>
                          <div className="ml-auto flex shrink-0 items-center gap-2 sm:ml-0">
                            <p className="whitespace-nowrap text-sm font-medium">
                              R$ {item.photo.price.toFixed(2)}
                            </p>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 shrink-0 text-muted-foreground hover:text-destructive"
                              onClick={() => handleRemoveItem(item.photo.id)}
                              aria-label="Excluir foto do pedido"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}

                <Separator />

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">
                      Subtotal ({cartItems.length} foto{cartItems.length !== 1 ? "s" : ""})
                    </span>
                    <span>R$ {subtotal.toFixed(2)}</span>
                  </div>
                  {discount > 0 && (
                    <div className="flex items-center justify-between text-sm text-green-600 dark:text-green-400">
                      <span>Desconto progressivo</span>
                      <span>- R$ {discount.toFixed(2)}</span>
                    </div>
                  )}
                  <div className="flex items-center justify-between">
                    <span className="font-medium">Total</span>
                    <span className="text-xl font-bold text-brand">R$ {total.toFixed(2)}</span>
                  </div>
                </div>

                <Separator />

                <div className="rounded-lg bg-secondary/50 p-3">
                  <p className="text-xs text-muted-foreground">
                    Apos o pagamento, suas fotos serao liberadas automaticamente sem marca dagua
                    e ficaram disponiveis em "Minhas Fotos".
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
    </div>
  )
}

function Loading() {
  return null
}

export default function PaymentPage() {
  return (
    <Suspense fallback={<Loading />}>
      <PaymentContent />
    </Suspense>
  )
}
