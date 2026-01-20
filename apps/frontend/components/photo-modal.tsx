"use client"

import Image from "next/image"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { X, ShoppingCart, Download, Share2, ChevronLeft, ChevronRight } from "lucide-react"
import type { Photo } from "@/lib/types"
import { VisuallyHidden } from "@radix-ui/react-visually-hidden"

interface PhotoModalProps {
  photo: Photo | null
  isOpen: boolean
  onClose: () => void
  onAddToCart?: (photo: Photo) => void
  onPrevious?: () => void
  onNext?: () => void
  hasPrevious?: boolean
  hasNext?: boolean
  isPurchasedView?: boolean
}

export function PhotoModal({
  photo,
  isOpen,
  onClose,
  onAddToCart,
  onPrevious,
  onNext,
  hasPrevious = false,
  hasNext = false,
  isPurchasedView = false,
}: PhotoModalProps) {
  if (!photo) return null

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-h-[90vh] max-w-4xl overflow-hidden border-border bg-card p-0">
        <VisuallyHidden>
          <DialogTitle>Visualizacao da foto</DialogTitle>
        </VisuallyHidden>
        <div className="relative flex flex-col">
          {/* Close button */}
          <Button
            variant="ghost"
            size="icon"
            className="absolute right-2 top-2 z-10 bg-background/50 hover:bg-background/80"
            onClick={onClose}
          >
            <X className="h-4 w-4" />
          </Button>

          {/* Image */}
          <div className="relative aspect-[4/3] w-full bg-secondary">
            <Image
              src={photo.thumbnailUrl || "/placeholder.svg"}
              alt="Foto do evento"
              fill
              className="object-contain"
              sizes="(max-width: 1024px) 100vw, 896px"
            />

            {/* Watermark for unpurchased */}
            {!photo.isPurchased && !isPurchasedView && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="rotate-[-30deg] select-none text-6xl font-bold uppercase tracking-widest text-foreground/15">
                  Registraaê
                </div>
              </div>
            )}

            {/* Navigation arrows */}
            {hasPrevious && (
              <Button
                variant="ghost"
                size="icon"
                className="absolute left-2 top-1/2 -translate-y-1/2 bg-background/50 hover:bg-background/80"
                onClick={onPrevious}
              >
                <ChevronLeft className="h-6 w-6" />
              </Button>
            )}
            {hasNext && (
              <Button
                variant="ghost"
                size="icon"
                className="absolute right-2 top-1/2 -translate-y-1/2 bg-background/50 hover:bg-background/80"
                onClick={onNext}
              >
                <ChevronRight className="h-6 w-6" />
              </Button>
            )}
          </div>

          {/* Actions bar */}
          <div className="flex items-center justify-between border-t border-border p-4">
            <div className="flex items-center gap-2">
              {photo.isPurchased || isPurchasedView ? (
                <Badge className="bg-success text-success-foreground">Comprada</Badge>
              ) : (
                <span className="text-lg font-semibold">R$ {photo.price.toFixed(2)}</span>
              )}
            </div>
            <div className="flex items-center gap-2">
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
