"use client"

import Image from "next/image"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { X, ShoppingCart, Download, Share2, ChevronLeft, ChevronRight, Trash2 } from "lucide-react"
import type { Photo } from "@/lib/types"
import { VisuallyHidden } from "@radix-ui/react-visually-hidden"

interface PhotoModalProps {
  photo: Photo | null
  isOpen: boolean
  onClose: () => void
  onAddToCart?: (photo: Photo) => void
  onDelete?: (photo: Photo) => void
  onPrevious?: () => void
  onNext?: () => void
  hasPrevious?: boolean
  hasNext?: boolean
  isPurchasedView?: boolean
  isOwner?: boolean
}

export function PhotoModal({
  photo,
  isOpen,
  onClose,
  onAddToCart,
  onDelete,
  onPrevious,
  onNext,
  hasPrevious = false,
  hasNext = false,
  isPurchasedView = false,
  isOwner = false,
}: PhotoModalProps) {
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
              src={photo.originalUrl || photo.thumbnailUrl || "/placeholder.svg"}
              alt="Foto do evento"
              fill
              className="object-contain"
              sizes="(max-width: 1024px) 100vw, 896px"
              onContextMenu={(e) => e.preventDefault()}
              draggable={false}
            />

            {/* Watermark for unpurchased - mais visível no modal */}
            {!photo.isPurchased && !isPurchasedView && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="rotate-[-30deg] select-none text-7xl font-bold uppercase tracking-widest text-foreground/25">
                  Registraaê
                </div>
                <div className="absolute inset-0 bg-[repeating-linear-gradient(45deg,transparent,transparent_10px,rgba(0,0,0,0.03)_10px,rgba(0,0,0,0.03)_20px)]"></div>
              </div>
            )}

            {/* Navigation arrows */}
            {hasPrevious && (
              <Button
                variant="ghost"
                size="icon"
                className="absolute left-2 top-1/2 z-10 h-12 w-12 -translate-y-1/2 cursor-pointer rounded-full bg-accent/40 hover:bg-accent/70 text-accent-foreground shadow-lg"
                onClick={onPrevious}
              >
                <ChevronLeft className="h-6 w-6" />
              </Button>
            )}
            {hasNext && (
              <Button
                variant="ghost"
                size="icon"
                className="absolute right-2 top-1/2 z-10 h-12 w-12 -translate-y-1/2 cursor-pointer rounded-full bg-accent/40 hover:bg-accent/70 text-accent-foreground shadow-lg"
                onClick={onNext}
              >
                <ChevronRight className="h-6 w-6" />
              </Button>
            )}
          </div>

          {/* Actions bar */}
          <div className="flex items-center justify-between border-t border-border px-4 py-3 shrink-0">
            <div className="flex items-center gap-2">
              {photo.isPurchased || isPurchasedView ? (
                <Badge className="bg-success text-success-foreground">Comprada</Badge>
              ) : (
                <span className="text-lg font-semibold">R$ {photo.price.toFixed(2)}</span>
              )}
            </div>
            <div className="flex items-center gap-2">
              {isOwner && (
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => {
                    if (onDelete && photo) {
                      onDelete(photo)
                    }
                  }}
                >
                  <Trash2 className="mr-2 h-4 w-4" />
                  Deletar Foto
                </Button>
              )}
              {photo.isPurchased || isPurchasedView ? (
                <>
                  <Button variant="outline" size="sm">
                    <Share2 className="mr-2 h-4 w-4" />
                    Compartilhar
                  </Button>
                  <Button size="sm">
                    <Download className="mr-2 h-4 w-4" />
                    Download
                  </Button>
                </>
              ) : (
                <Button size="sm" onClick={() => onAddToCart?.(photo)}>
                  <ShoppingCart className="mr-2 h-4 w-4" />
                  Adicionar ao Carrinho
                </Button>
              )}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
