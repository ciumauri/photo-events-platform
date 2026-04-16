"use client"

import { useState, useEffect } from "react"
import Image from "next/image"
import { Dialog, DialogContent, DialogTitle, DialogClose } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { X, ShoppingCart, Download, Share2, ChevronLeft, ChevronRight, Trash2, Check, Sparkles } from "lucide-react"
import { cn, coerceBooleanish } from "@/lib/utils"
import type { Photo, Album } from "@/lib/types"
import { VisuallyHidden } from "@radix-ui/react-visually-hidden"
import { createShareDownloadLink, downloadPhoto } from "@/lib/api/photos"
import { getSiteUrl } from "@/lib/site-url"
import { toast } from "@/lib/utils/toast"
import { useCart } from "@/lib/contexts/cart-context"

interface PhotoModalProps {
  photo: Photo | null
  isOpen: boolean
  onClose: () => void
  onAddToCart?: (photo: Photo) => void
  onRemoveFromCart?: (photoId: string) => void
  onDelete?: (photo: Photo) => void
  onDeleteMultiple?: (photoIds: string[]) => void
  onPrevious?: () => void
  onNext?: () => void
  hasPrevious?: boolean
  hasNext?: boolean
  isPurchasedView?: boolean
  isOwner?: boolean
  isInCart?: boolean // Se a foto está no carrinho
  allPhotos?: Photo[] // Todas as fotos do álbum para seleção múltipla
  album?: Album | null // Álbum para verificar allowFreeDownload e pricePerPhoto
  onImproveWithAI?: (photo: Photo) => void // Processar com IA (apenas planos pagos)
  hasAiAccess?: boolean // Se o usuário tem plano PRO ou superior
  /** URL da página (ex.: álbum) para partilhar / copiar link desta foto */
  sharePageUrl?: string | null
  /** Álbum pago: gera link temporário para ZIP ao abrir o painel de partilha. */
  purchasedShareUsesExpiringLink?: boolean
}

export function PhotoModal({
  photo,
  isOpen,
  onClose,
  onAddToCart,
  onRemoveFromCart,
  onDelete,
  onDeleteMultiple,
  onPrevious,
  onNext,
  hasPrevious = false,
  hasNext = false,
  isPurchasedView = false,
  isOwner = false,
  isInCart = false,
  allPhotos = [],
  album = null,
  onImproveWithAI,
  hasAiAccess = false,
  sharePageUrl = null,
  purchasedShareUsesExpiringLink = false,
}: PhotoModalProps) {
  const { setCartOpen, cartCount } = useCart()
  const [shareSheetOpen, setShareSheetOpen] = useState(false)
  const [expiringShareUrl, setExpiringShareUrl] = useState<string | null>(null)
  const [shareLinkLoading, setShareLinkLoading] = useState(false)
  const [shareLinkError, setShareLinkError] = useState<string | null>(null)
  const [multiSelectMode, setMultiSelectMode] = useState(false)
  const [selectedPhotos, setSelectedPhotos] = useState<Set<string>>(new Set())
  const [imageError, setImageError] = useState(false)
  const [imageSrc, setImageSrc] = useState<string>("/placeholder.svg")

  // Reset seleção quando modal fecha
  useEffect(() => {
    if (!isOpen) {
      setShareSheetOpen(false)
      setMultiSelectMode(false)
      setSelectedPhotos(new Set())
      setImageError(false)
      setImageSrc("/placeholder.svg")
      setExpiringShareUrl(null)
      setShareLinkLoading(false)
      setShareLinkError(null)
    }
  }, [isOpen])

  useEffect(() => {
    if (!shareSheetOpen) {
      setExpiringShareUrl(null)
      setShareLinkError(null)
      setShareLinkLoading(false)
      return
    }
    if (!purchasedShareUsesExpiringLink || !photo) return
    let cancelled = false
    setShareLinkLoading(true)
    setShareLinkError(null)
    setExpiringShareUrl(null)
    void createShareDownloadLink([photo.id])
      .then((res) => {
        const u = `${getSiteUrl()}/partilha-fotos?t=${encodeURIComponent(res.token)}`
        if (!cancelled) setExpiringShareUrl(u)
      })
      .catch((e) => {
        if (!cancelled) {
          setShareLinkError(e instanceof Error ? e.message : "Erro ao gerar link.")
        }
      })
      .finally(() => {
        if (!cancelled) setShareLinkLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [shareSheetOpen, purchasedShareUsesExpiringLink, photo?.id])

  useEffect(() => {
    if (!shareSheetOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return
      e.preventDefault()
      e.stopPropagation()
      setShareSheetOpen(false)
    }
    document.addEventListener("keydown", onKeyDown, true)
    return () => document.removeEventListener("keydown", onKeyDown, true)
  }, [shareSheetOpen])

  // Reset erro de imagem e atualizar src quando foto muda
  useEffect(() => {
    if (photo) {
      const url = photo.originalUrl || photo.thumbnailUrl || "/placeholder.svg"
      if (url && !url.startsWith("s3://") && url.startsWith("http")) {
        setImageSrc(url)
        setImageError(false)
      } else {
        setImageSrc("/placeholder.svg")
      }
    }
  }, [photo?.id, photo?.originalUrl, photo?.thumbnailUrl])

  const togglePhotoSelection = (photoId: string) => {
    setSelectedPhotos((prev) => {
      const newSet = new Set(prev)
      if (newSet.has(photoId)) {
        newSet.delete(photoId)
      } else {
        newSet.add(photoId)
      }
      return newSet
    })
  }

  const handleDeleteSelected = () => {
    if (onDeleteMultiple && selectedPhotos.size > 0) {
      onDeleteMultiple(Array.from(selectedPhotos))
      setSelectedPhotos(new Set())
      setMultiSelectMode(false)
    }
  }

  // Alinhado a GET /api/photos/:id/download — não exigir `album` se comprada / vista comprada / preço da foto zero
  const canDownload = () => {
    if (!photo) return false
    if (photo.isPurchased || isPurchasedView) return true
    const photoPriceZero =
      photo.price == null ||
      Number(photo.price) === 0 ||
      Math.abs(Number(photo.price)) < 1e-9
    if (photoPriceZero) return true
    if (!album) return false
    const rawAlbum = album as Album & { allow_free_download?: unknown }
    const albumPriceZero =
      album.pricePerPhoto == null ||
      Number(album.pricePerPhoto) === 0 ||
      Math.abs(Number(album.pricePerPhoto)) < 1e-9
    const allowFree =
      coerceBooleanish(album.allowFreeDownload) || coerceBooleanish(rawAlbum.allow_free_download)
    return allowFree || albumPriceZero
  }

  const resolveShareUrl = () => {
    if (sharePageUrl?.trim()) return sharePageUrl.trim()
    if (purchasedShareUsesExpiringLink) return expiringShareUrl?.trim() ?? ""
    if (typeof window !== "undefined") return window.location.href
    return ""
  }

  const getShareUrl = () => {
    const url = resolveShareUrl()
    return url
  }

  const getShareMessage = () => {
    const url = getShareUrl()
    if (purchasedShareUsesExpiringLink && url) {
      return `Descarregue a foto original (ZIP). O link expira em algumas horas: ${url}`
    }
    if (album?.name) {
      return `Veja as fotos do álbum «${album.name}»: ${url}`
    }
    return `Veja esta página no Registraaê: ${url}`
  }

  const handleCopyShareLink = async () => {
    if (shareLinkLoading) {
      toast.info("A gerar o link…", { description: "Aguarde um instante." })
      return
    }
    if (shareLinkError) {
      toast.error("Não foi possível copiar", { description: shareLinkError })
      return
    }
    const url = getShareUrl()
    if (!url) {
      toast.error("Não foi possível copiar", { description: "URL indisponível." })
      return
    }
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url)
        toast.success("Link copiado", {
          description: "Cole onde quiser para partilhar.",
          duration: 3000,
        })
        return
      }
      toast.info("Copie o link manualmente", { description: url.slice(0, 96) })
    } catch (err) {
      console.error(err)
      toast.error("Não foi possível copiar o link")
    }
  }

  const openWhatsappShare = () => {
    const url = getShareUrl()
    if (!url) return
    const text = encodeURIComponent(getShareMessage())
    window.open(`https://wa.me/?text=${text}`, "_blank", "noopener,noreferrer")
  }

  const openFacebookShare = () => {
    const url = getShareUrl()
    if (!url) return
    window.open(
      `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`,
      "_blank",
      "noopener,noreferrer"
    )
  }

  const openXShare = () => {
    const url = getShareUrl()
    if (!url) return
    const text = encodeURIComponent(
      album?.name ? `Álbum: ${album.name}` : "Registraaê"
    )
    window.open(
      `https://twitter.com/intent/tweet?text=${text}&url=${encodeURIComponent(url)}`,
      "_blank",
      "noopener,noreferrer"
    )
  }

  const handleDownload = async () => {
    if (!photo) return

    try {
      await downloadPhoto(photo.id)
      toast.success("Download iniciado", {
        description: "A foto está sendo baixada.",
      })
    } catch (error) {
      console.error("Error downloading photo:", error)
      const errorMessage = error instanceof Error ? error.message : "Erro ao fazer download"
      toast.error("Erro ao fazer download", {
        description: errorMessage,
      })
    }
  }

  if (!photo) return null

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent
        showClose={false}
        className={cn(
          "fixed inset-0 left-0 top-0 z-50 flex h-dvh max-h-dvh w-full max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-none border-0 bg-background p-0 shadow-none",
          "data-[state=open]:slide-in-from-bottom-0 data-[state=closed]:slide-out-to-bottom-0",
        )}
      >
        <VisuallyHidden>
          <DialogTitle>Visualizacao da foto</DialogTitle>
        </VisuallyHidden>
        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
          {/* Barra superior: título + ações alinhadas (fechar integrado — evita sobrepor ícones) */}
          <header className="relative z-40 flex min-h-[52px] shrink-0 items-center justify-between gap-3 border-b border-border bg-card px-3 py-2.5 pt-[max(0.625rem,env(safe-area-inset-top,0px))] sm:min-h-14 sm:px-4">
            <div className="min-w-0 flex-1 pr-2">
              <p className="truncate text-xs font-medium text-foreground sm:text-sm">
                Foto · <span className="font-mono text-muted-foreground">{photo.id}</span>
              </p>
              {album?.name ? (
                <p className="truncate text-[11px] text-muted-foreground sm:text-xs">{album.name}</p>
              ) : null}
            </div>
            <div className="flex shrink-0 items-center gap-3 sm:gap-4">
              {!isOwner ? (
                <div className="relative flex h-10 w-10 shrink-0 items-center justify-center">
                  <Button
                    type="button"
                    variant="secondary"
                    size="icon"
                    className="h-10 w-10 rounded-full border border-border/80 bg-muted/80 text-foreground shadow-sm hover:bg-muted"
                    aria-label={cartCount > 0 ? `Ver carrinho (${cartCount} itens)` : "Ver carrinho"}
                    onClick={() => setCartOpen(true)}
                  >
                    <ShoppingCart className="h-5 w-5" />
                  </Button>
                  {cartCount > 0 ? (
                    <span
                      className="pointer-events-none absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full border-2 border-background bg-brand px-0.5 text-[10px] font-bold leading-none text-white"
                      aria-hidden
                    >
                      {cartCount > 9 ? "9+" : cartCount}
                    </span>
                  ) : null}
                </div>
              ) : null}
              <Button
                type="button"
                variant="secondary"
                size="icon"
                className="h-10 w-10 shrink-0 rounded-full border border-border/80 bg-muted/80 text-foreground shadow-sm hover:bg-muted"
                aria-label="Partilhar foto ou link do álbum"
                onClick={() => setShareSheetOpen(true)}
              >
                <Share2 className="h-5 w-5" />
              </Button>
              <DialogClose
                aria-label="Fechar"
                className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full border border-border/80 bg-muted/80 text-foreground shadow-sm transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X className="h-5 w-5" />
                <span className="sr-only">Fechar</span>
              </DialogClose>
            </div>
          </header>

          {/* Imagem: ocupa o espaço restante; object-contain encaixa em qualquer ecrã */}
          <div
            className="relative min-h-0 min-w-0 flex-1 bg-secondary"
            onContextMenu={(e) => e.preventDefault()}
          >
            <Image
              src={imageSrc}
              alt="Foto do álbum"
              fill
              className="object-contain"
              sizes="(max-width: 1024px) 100vw, 896px"
              onContextMenu={(e) => e.preventDefault()}
              draggable={false}
              onError={() => {
                if (!imageError && photo?.thumbnailUrl && photo.thumbnailUrl !== imageSrc) {
                  setImageSrc(photo.thumbnailUrl)
                  setImageError(true)
                } else {
                  setImageSrc("/placeholder.svg")
                  setImageError(true)
                }
              }}
              unoptimized={imageSrc.startsWith("http") && !imageSrc.includes("localhost")}
            />

            {/* Checkbox de seleção múltipla (apenas para dono) */}
            {isOwner && multiSelectMode && (
              <div
                data-testid="photo-modal-multiselect-checkbox"
                className={cn(
                  "absolute top-4 left-4 flex h-8 w-8 items-center justify-center rounded border-2 transition-all cursor-pointer z-20 shadow-lg",
                  selectedPhotos.has(photo.id)
                    ? "bg-brand border-brand"
                    : "bg-background/95 border-border hover:border-brand/50"
                )}
                onClick={(e) => {
                  e.stopPropagation()
                  togglePhotoSelection(photo.id)
                }}
              >
                {selectedPhotos.has(photo.id) && <Check className="h-5 w-5 text-white font-bold" />}
              </div>
            )}

            {/* Navigation arrows */}
            {hasPrevious && (
              <Button
                variant="ghost"
                size="icon"
                className="absolute left-2 top-1/2 z-10 h-12 w-12 -translate-y-1/2 cursor-pointer rounded-full bg-brand/40 hover:bg-brand/70 text-white shadow-lg"
                onClick={onPrevious}
              >
                <ChevronLeft className="h-6 w-6" />
              </Button>
            )}
            {hasNext && (
              <Button
                variant="ghost"
                size="icon"
                className="absolute right-2 top-1/2 z-10 h-12 w-12 -translate-y-1/2 cursor-pointer rounded-full bg-brand/40 hover:bg-brand/70 text-white shadow-lg"
                onClick={onNext}
              >
                <ChevronRight className="h-6 w-6" />
              </Button>
            )}
          </div>

          {/* Barra fixa no fundo — respeita safe area em telemóveis */}
          <div className="flex shrink-0 flex-col gap-3 border-t border-border bg-card px-3 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom,0px))] sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-4 sm:pb-3">
            <div className="flex min-w-0 flex-1 items-center gap-2">
              {multiSelectMode && selectedPhotos.size > 0 ? (
                <span className="text-sm font-medium text-muted-foreground">
                  {selectedPhotos.size} foto{selectedPhotos.size !== 1 ? "s" : ""} selecionada{selectedPhotos.size !== 1 ? "s" : ""}
                </span>
              ) : (
                <>
                  {photo.isPurchased || isPurchasedView ? (
                    <Badge className="bg-success text-success-foreground">Comprada</Badge>
                  ) : !isOwner ? (
                    <span className="text-lg font-semibold">R$ {photo.price.toFixed(2)}</span>
                  ) : (
                    <Badge variant="secondary">Sua foto</Badge>
                  )}
                </>
              )}
            </div>
            <div className="flex w-full flex-wrap items-stretch justify-end gap-2 sm:w-auto sm:max-w-[min(100%,36rem)] sm:items-center">
              {isOwner && (
                <>
                  {multiSelectMode ? (
                    <>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setMultiSelectMode(false)
                          setSelectedPhotos(new Set())
                        }}
                      >
                        Cancelar
                      </Button>
                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={handleDeleteSelected}
                        disabled={selectedPhotos.size === 0}
                      >
                        <Trash2 className="mr-2 h-4 w-4" />
                        Excluir Selecionadas ({selectedPhotos.size})
                      </Button>
                    </>
                  ) : (
                    <>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setMultiSelectMode(true)}
                      >
                        Selecionar Fotos
                      </Button>
                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={() => {
                          if (onDelete && photo) {
                            onDelete(photo)
                          }
                        }}
                      >
                        <Trash2 className="h-4 w-4" />
                        Deletar Foto
                      </Button>
                    </>
                  )}
                </>
              )}
              {/* Download / partilha: qualquer utilizador (incl. dono) quando o álbum permitir ou preço zero / comprada */}
              {canDownload() && !multiSelectMode && (
                <Button size="sm" onClick={handleDownload}>
                  <Download className="mr-2 h-4 w-4" />
                  Download
                </Button>
              )}
              {/* Carrinho: só visitantes e quando ainda não há direito a download direto */}
              {!isOwner && !canDownload() && !multiSelectMode && (
                <>
                  {isInCart ? (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        if (onRemoveFromCart && photo) {
                          onRemoveFromCart(photo.id)
                        }
                      }}
                    >
                      <ShoppingCart className="mr-2 h-4 w-4" />
                      Remover do Carrinho
                    </Button>
                  ) : (
                    <Button size="sm" onClick={() => onAddToCart?.(photo)}>
                      <ShoppingCart className="mr-2 h-4 w-4" />
                      Adicionar ao Carrinho
                    </Button>
                  )}
                </>
              )}
              {/* Botão Melhorar com IA - apenas dono do álbum e plano pago (PRO+) */}
              {isOwner && hasAiAccess && !multiSelectMode && (
                <Button
                  size="sm"
                  onClick={() => onImproveWithAI?.(photo)}
                  className="bg-brand text-white hover:bg-brand"
                >
                  <Sparkles className="h-4 w-4" />
                  Melhorar com IA
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* Painel de partilha (estilo cartão claro, como apps de referência) */}
        {shareSheetOpen ? (
          <div
            className="fixed inset-0 z-100 flex items-end justify-center sm:items-center sm:p-4"
            role="presentation"
          >
            <button
              type="button"
              aria-label="Fechar partilha"
              className="absolute inset-0 bg-black/75 backdrop-blur-[2px]"
              onClick={() => setShareSheetOpen(false)}
            />
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="photo-share-title"
              className="relative z-10 flex max-h-[min(90dvh,640px)] w-full max-w-md flex-col rounded-t-2xl border border-neutral-200 bg-white p-5 text-neutral-900 shadow-2xl sm:rounded-2xl sm:p-6 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50"
            >
              <div className="mb-1 flex items-start justify-between gap-4">
                <h2 id="photo-share-title" className="text-lg font-bold tracking-tight sm:text-xl">
                  Partilhar
                </h2>
                <button
                  type="button"
                  aria-label="Fechar"
                  className="-mr-1 -mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-neutral-900 transition-colors hover:bg-neutral-100 dark:text-neutral-100 dark:hover:bg-neutral-800"
                  onClick={() => setShareSheetOpen(false)}
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <p className="mb-5 text-sm leading-relaxed text-neutral-600 dark:text-neutral-400">
                {purchasedShareUsesExpiringLink
                  ? "Este link permite que outra pessoa descarregue a foto original (ZIP) sem iniciar sessão. Expira ao fim de algumas horas."
                  : "Partilhe com os seus amigos usando o link abaixo ou pelas redes sociais."}
              </p>
              {shareLinkLoading ? (
                <p className="mb-3 flex items-center justify-center gap-2 text-sm text-neutral-600 dark:text-neutral-400">
                  <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-brand border-t-transparent" />
                  A gerar link seguro…
                </p>
              ) : null}
              {shareLinkError ? (
                <p className="mb-3 text-sm text-destructive">{shareLinkError}</p>
              ) : null}
              <p className="mb-1.5 text-xs font-semibold text-neutral-800 dark:text-neutral-200">
                {purchasedShareUsesExpiringLink ? "Link de download (temporário):" : "Link da página:"}
              </p>
              <Input
                readOnly
                value={getShareUrl() || ""}
                onFocus={(e) => e.target.select()}
                className="mb-3 border-neutral-300 bg-neutral-50 font-mono text-xs text-neutral-900 dark:border-neutral-600 dark:bg-neutral-900 dark:text-neutral-100 sm:text-sm"
                aria-label="URL para partilhar"
              />
              <Button
                type="button"
                className="h-11 w-full rounded-xl bg-brand font-semibold text-brand-foreground hover:bg-brand/90"
                disabled={shareLinkLoading || !!shareLinkError || !getShareUrl()}
                onClick={() => void handleCopyShareLink()}
              >
                Copiar link
              </Button>
              <p className="my-4 text-center text-xs font-medium text-neutral-500 dark:text-neutral-500">ou</p>
              <div className="flex justify-center gap-3 sm:gap-4">
                <button
                  type="button"
                  aria-label="Partilhar no WhatsApp"
                  disabled={shareLinkLoading || !!shareLinkError || !getShareUrl()}
                  className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#25D366] text-white shadow-sm transition-opacity hover:opacity-90 enabled:cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 sm:h-14 sm:w-14"
                  onClick={openWhatsappShare}
                >
                  <span className="sr-only">WhatsApp</span>
                  <svg className="h-7 w-7 sm:h-8 sm:w-8" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.435 9.884-9.881 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
                  </svg>
                </button>
                <button
                  type="button"
                  aria-label="Partilhar no Facebook"
                  disabled={shareLinkLoading || !!shareLinkError || !getShareUrl()}
                  className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#1877F2] text-white shadow-sm transition-opacity hover:opacity-90 enabled:cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 sm:h-14 sm:w-14"
                  onClick={openFacebookShare}
                >
                  <span className="sr-only">Facebook</span>
                  <svg className="h-6 w-6 sm:h-7 sm:w-7" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                    <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
                  </svg>
                </button>
                <button
                  type="button"
                  aria-label="Partilhar no X"
                  disabled={shareLinkLoading || !!shareLinkError || !getShareUrl()}
                  className="flex h-12 w-12 items-center justify-center rounded-xl bg-neutral-900 text-white shadow-sm transition-opacity hover:opacity-90 enabled:cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 sm:h-14 sm:w-14 dark:bg-white dark:text-neutral-900"
                  onClick={openXShare}
                >
                  <span className="sr-only">X</span>
                  <svg className="h-5 w-5 sm:h-6 sm:w-6" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                  </svg>
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
