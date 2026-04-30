"use client"

import { useState, useEffect, useCallback, useMemo, Suspense } from "react"
import { useSearchParams, useRouter } from "next/navigation"
import { toast } from "@/lib/utils/toast"
import Link from "next/link"
import Image from "next/image"
import { Header } from "@/components/header"
import { PaymentMethods } from "@/components/payment-methods"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { ChevronLeft, CheckCircle2, Download, Share2, Loader2, Trash2 } from "lucide-react"
import {
  fetchAlbumById,
  fetchPhotosByAlbumId,
  createOrder,
  createGuestOrder,
  downloadPhoto,
  downloadPhotosAsZip,
  createShareDownloadLink,
} from "@/lib/api"
import { getAccessToken, persistAuthSessionFromGuestCheckout } from "@/lib/api/auth"
import type { PhotoCheckoutSessionPollResult } from "@/lib/api/checkout"
import { getSiteUrl } from "@/lib/site-url"
import { albumAllowsPublicAlbumSharePage } from "@/lib/utils"
import type { Photo, Album } from "@/lib/types"
import { useAuth } from "@/lib/contexts/auth-context"
import { useCart } from "@/lib/contexts/cart-context"
import { computeCartTotals } from "@/lib/contexts/cart-context"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

/** Marca na sessão do browser que este carrinho já foi pago (para mostrar ecrã de sucesso após refresh). */
const PAGAMENTO_OK_KEY = "registraae_pagamento_concluido"

function PaymentContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const { user, refreshUser } = useAuth()
  const { clearCart, removeFromCart } = useCart()
  const [paymentComplete, setPaymentComplete] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [cartItems, setCartItems] = useState<{ photo: Photo; album: Album }[]>([])
  const [customerEmail, setCustomerEmail] = useState("")
  const [customerName, setCustomerName] = useState("")
  const [isProcessingPayment, setIsProcessingPayment] = useState(false)
  const [downloadingPhotoId, setDownloadingPhotoId] = useState<string | null>(null)
  const [isDownloadingAll, setIsDownloadingAll] = useState(false)

  useEffect(() => {
    async function loadCartItems() {
      const itemIds = searchParams.get("items")?.split(",") || []
      const albumId = searchParams.get("album") || searchParams.get("event") // Compatibilidade com URLs antigas

      if (itemIds.length === 0) {
        router.push("/")
        return
      }

      try {
        // Buscar álbum
        const album = albumId ? await fetchAlbumById(albumId) : null
        if (!album) {
          router.push("/")
          return
        }

        // Buscar fotos com o preço do álbum
        const photos = await fetchPhotosByAlbumId(albumId || "", album.pricePerPhoto)
        const items = itemIds
          .map((id) => {
            const photo = photos.find((p) => p.id === id)
            if (photo && album) {
              return { photo, album }
            }
            return null
          })
          .filter(Boolean) as { photo: Photo; album: Album }[]

        setCartItems(items)

        // Restaurar ecrã "Pagamento confirmado" após F5 (token já pode existir antes do `user` hidratar)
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
    }

    loadCartItems()
  }, [searchParams, router])

  const { subtotal, discount, total } = computeCartTotals(cartItems)

  const photoPurchaseForCheckout = useMemo(() => {
    const albumId = searchParams.get("album") || searchParams.get("event")
    if (!albumId || cartItems.length === 0) return undefined
    return {
      albumId,
      items: cartItems.map((item) => ({ photo_id: item.photo.id, price: item.photo.price })),
      customerName: customerName.trim() || undefined,
    }
  }, [searchParams, cartItems, customerName])

  const handleCheckoutSessionFulfilled = useCallback(
    async (p: PhotoCheckoutSessionPollResult) => {
      if (paymentComplete) return
      if (p.status !== "FULFILLED" || !p.order_id) return
      if (p.error) {
        toast.error("Não foi possível concluir a sessão automaticamente", {
          description: p.error,
        })
        return
      }
      if (user) {
        clearCart({ silent: true })
        setPaymentComplete(true)
        try {
          const albumId = searchParams.get("album") || searchParams.get("event")
          if (albumId) {
            const photoIds = cartItems.map((i) => i.photo.id).sort()
            if (typeof window !== "undefined") {
              sessionStorage.setItem(
                PAGAMENTO_OK_KEY,
                JSON.stringify({ albumId, photoIds, at: Date.now() }),
              )
            }
          }
        } catch {
          /* ignore */
        }
        toast.success("Pagamento confirmado!", {
          description: `${cartItems.length} foto(s) agora estão disponíveis para download.`,
          duration: 2000,
        })
        return
      }
      if (p.access_token && p.refresh_token && p.user) {
        persistAuthSessionFromGuestCheckout({
          access_token: p.access_token,
          refresh_token: p.refresh_token,
          user: p.user,
        })
        await refreshUser()
        toast.success("Pedido criado com sucesso!", {
          description:
            "Já pode descarregar as fotos aqui. Receberá também um e-mail com os detalhes e como definir a palavra-passe da conta.",
        })
        clearCart({ silent: true })
        setPaymentComplete(true)
        try {
          const albumId = searchParams.get("album") || searchParams.get("event")
          if (albumId) {
            const photoIds = cartItems.map((i) => i.photo.id).sort()
            if (typeof window !== "undefined") {
              sessionStorage.setItem(
                PAGAMENTO_OK_KEY,
                JSON.stringify({ albumId, photoIds, at: Date.now() }),
              )
            }
          }
        } catch {
          /* ignore */
        }
        return
      }
      toast.error("Conclusão do pedido incompleta. Use «Concluir pedido» se já pagou.", { duration: 8000 })
    },
    [paymentComplete, user, cartItems, searchParams, clearCart, refreshUser],
  )

  const handleRemoveItem = (photoId: string) => {
    removeFromCart(photoId)
    const newItems = cartItems.filter((i) => i.photo.id !== photoId)
    setCartItems(newItems)
    const albumId = searchParams.get("album") || searchParams.get("event")
    if (newItems.length === 0) {
      router.push(albumId ? `/album/${albumId}` : "/albuns")
      return
    }
    const newIds = newItems.map((i) => i.photo.id).join(",")
    router.replace(`/pagamento?items=${newIds}&album=${albumId || ""}`)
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

    const albumId = searchParams.get("album") || searchParams.get("event") // Compatibilidade com URLs antigas
    if (!albumId) {
      toast.error("Álbum não encontrado")
      return
    }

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
          album_id: albumId,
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
          album_id: albumId,
          customer_email: customerEmail,
          customer_name: customerName || undefined,
          items,
          payment_method: pay.method,
          ...gatewayProof,
        })

        persistAuthSessionFromGuestCheckout(guestRes)
        await refreshUser()

        toast.success("Pedido criado com sucesso!", {
          description:
            "Já pode descarregar as fotos aqui. Receberá também um e-mail com os detalhes e como definir a palavra-passe da conta.",
        })
      }

      clearCart({ silent: true })
      setPaymentComplete(true)
      try {
        const photoIds = cartItems.map((i) => i.photo.id).sort()
        if (typeof window !== "undefined") {
          sessionStorage.setItem(
            PAGAMENTO_OK_KEY,
            JSON.stringify({ albumId, photoIds, at: Date.now() }),
          )
        }
      } catch {
        /* ignore */
      }
      toast.success("Pagamento confirmado!", {
        description: `${cartItems.length} foto(s) agora estão disponíveis para download.`,
        duration: 2000,
      })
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
      await downloadPhotosAsZip(cartItems.map((item) => item.photo.id))
      toast.success("ZIP a descarregar", {
        description: `${cartItems.length} foto(s) num único ficheiro.`,
      })
    } catch (err) {
      toast.error("Não foi possível gerar o ZIP", {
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
        text = `Descarregue a foto original (ZIP). O link expira em ${exp.toLocaleString("pt-PT")}.`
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
          : "Válido só por algumas horas; quem abrir descarrega o ZIP.",
      })
    } catch {
      toast.error("Não foi possível copiar o link")
    }
  }

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-brand" />
      </div>
    )
  }

  if (paymentComplete) {
    return (
      <div className="flex flex-col min-h-screen bg-background">
        <Header />
        <main className="flex-1 mx-auto max-w-2xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="text-center">
            <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-success/10">
              <CheckCircle2 className="h-10 w-10 text-success" />
            </div>
            <h1 className="text-2xl font-bold sm:text-3xl">Pagamento Confirmado!</h1>
            <p className="mt-2 text-muted-foreground">
              Suas fotos ja estao disponiveis para download
            </p>
          </div>

          <Card className="mt-8 border-border bg-card">
            <CardHeader>
              <CardTitle>Suas Fotos</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 sm:grid-cols-2">
                {cartItems.map((item) => (
                  <div
                    key={item.photo.id}
                    className="relative overflow-hidden rounded-lg border border-border"
                  >
                    <div className="relative aspect-square" onContextMenu={(e) => e.preventDefault()}>
                      <Image
                        src={item.photo.thumbnailUrl || "/placeholder.svg"}
                        alt="Foto comprada"
                        fill
                        className="object-cover"
                        sizes="(max-width: 640px) 100vw, 300px"
                        onContextMenu={(e) => e.preventDefault()}
                        draggable={false}
                      />
                    </div>
                    <div className="p-3">
                      <p className="text-sm font-medium line-clamp-1">{item.album.name}</p>
                      <p className="text-xs text-muted-foreground">Foto #{item.photo.id}</p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          className="min-w-28 flex-1"
                          disabled={downloadingPhotoId === item.photo.id || isDownloadingAll}
                          onClick={() => void handleDownloadPhoto(item.photo.id)}
                        >
                          {downloadingPhotoId === item.photo.id ? (
                            <Loader2 className="mr-1 h-4 w-4 animate-spin" />
                          ) : (
                            <Download className="mr-1 h-4 w-4" />
                          )}
                          Baixar
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="min-w-28 flex-1 bg-transparent"
                          onClick={() => void handleSharePhoto(item)}
                        >
                          <Share2 className="mr-1 h-4 w-4" />
                          Compartilhar
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <Separator className="my-6" />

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
    <div className="flex flex-col min-h-screen bg-background">
      <Header />

      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6 lg:px-8">
        <Link
          href="/albuns"
          className="mb-6 inline-flex items-center text-sm text-muted-foreground hover:text-foreground"
        >
          <ChevronLeft className="mr-1 h-4 w-4" />
          Voltar
        </Link>

        <h1 className="mb-8 text-2xl font-bold sm:text-3xl">Finalizar Compra</h1>

        <div className="grid gap-8 lg:grid-cols-5">
          {/* Payment Methods */}
          <div className="lg:col-span-3 space-y-6">
            {/* Customer Info (apenas se não estiver logado) */}
            {!user && (
              <Card className="border-border bg-card">
                <CardHeader>
                  <CardTitle>Informações de Contato</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="email">Email *</Label>
                    <Input
                      id="email"
                      type="email"
                      placeholder="seu@email.com"
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      required
                      className="bg-secondary"
                    />
                    <p className="text-xs text-muted-foreground">
                      Se você já tem uma conta, suas fotos serão vinculadas automaticamente.
                      Caso contrário, uma conta será criada e você receberá um email com sua senha.
                    </p>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="name">Nome (opcional)</Label>
                    <Input
                      id="name"
                      type="text"
                      placeholder="Seu nome"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      className="bg-secondary"
                    />
                  </div>
                </CardContent>
              </Card>
            )}

            <PaymentMethods
              total={total}
              payerEmail={(user?.email?.trim() || customerEmail.trim()) || ""}
              onPaymentComplete={handlePaymentComplete}
              isProcessing={isProcessingPayment}
              photoPurchaseDraft={photoPurchaseForCheckout}
              accessToken={getAccessToken()}
              onCheckoutSessionFulfilled={handleCheckoutSessionFulfilled}
            />
          </div>

          {/* Order Summary */}
          <div className="lg:col-span-2">
            <Card className="sticky top-24 border-border bg-card">
              <CardHeader>
                <CardTitle>Resumo do Pedido</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {cartItems.map((item) => (
                  <div key={item.photo.id} className="flex items-start gap-3">
                    <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-md" onContextMenu={(e) => e.preventDefault()}>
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
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium line-clamp-1">{item.album.name}</p>
                      <p className="text-xs text-muted-foreground">Foto #{item.photo.id}</p>
                    </div>
                    <p className="text-sm font-medium shrink-0">R$ {item.photo.price.toFixed(2)}</p>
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
