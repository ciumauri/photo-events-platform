"use client"

import { useState, useEffect } from "react"
import Image from "next/image"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { X, ShoppingCart, Download, Share2, ChevronLeft, ChevronRight, Trash2, Check, Sparkles } from "lucide-react"
import { cn, coerceBooleanish } from "@/lib/utils"
import type { Photo, Album } from "@/lib/types"
import { VisuallyHidden } from "@radix-ui/react-visually-hidden"
import { downloadPhoto } from "@/lib/api/photos"
import { toast } from "@/lib/utils/toast"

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
}: PhotoModalProps) {
  const [multiSelectMode, setMultiSelectMode] = useState(false)
  const [selectedPhotos, setSelectedPhotos] = useState<Set<string>>(new Set())
  const [imageError, setImageError] = useState(false)
  const [imageSrc, setImageSrc] = useState<string>("/placeholder.svg")

  // Reset seleção quando modal fecha
  useEffect(() => {
    if (!isOpen) {
      setMultiSelectMode(false)
      setSelectedPhotos(new Set())
      setImageError(false)
      setImageSrc("/placeholder.svg")
    }
  }, [isOpen])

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
      <DialogContent className="max-h-[90vh] max-w-4xl overflow-hidden border-border bg-card p-0">
        <VisuallyHidden>
          <DialogTitle>Visualizacao da foto</DialogTitle>
        </VisuallyHidden>
        <div className="flex flex-col">
          {/* Image */}
          <div className="relative aspect-4/3 w-full shrink-0 bg-secondary" onContextMenu={(e) => e.preventDefault()}>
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

            {/* Download no próprio preview — sempre visível quando o álbum permite ou foto grátis/comprada */}
            {canDownload() && !multiSelectMode && (
              <div className="pointer-events-auto absolute right-3 top-3 z-20 flex flex-col items-end gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  className="h-9 gap-1.5 border border-border bg-background/95 shadow-md backdrop-blur-sm hover:bg-background"
                  onClick={(e) => {
                    e.stopPropagation()
                    void handleDownload()
                  }}
                  aria-label="Baixar foto original"
                >
                  <Download className="h-4 w-4 shrink-0" />
                  <span className="text-sm font-medium">Baixar</span>
                </Button>
              </div>
            )}
          </div>

          {/* Actions bar */}
          <div className="flex flex-col gap-3 border-t border-border px-4 py-3 shrink-0 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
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
            <div className="flex flex-wrap items-center justify-end gap-2 sm:max-w-[min(100%,36rem)]">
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
                <>
                  <Button variant="outline" size="sm">
                    <Share2 className="mr-2 h-4 w-4" />
                    Compartilhar
                  </Button>
                  <Button size="sm" onClick={handleDownload}>
                    <Download className="mr-2 h-4 w-4" />
                    Download
                  </Button>
                </>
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
      </DialogContent>
    </Dialog>
  )
}
