"use client"

import React, { useState, useEffect } from "react"
import Image from "next/image"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Check, ShoppingCart, Download, Share2, Eye, Trash2, Loader2 } from "lucide-react"
import { cn, shouldUseUnoptimizedImage } from "@/lib/utils"
import type { Photo } from "@/lib/types"

interface PhotoCardProps {
  photo: Photo
  onSelect?: (photo: Photo) => void
  onDeselect?: (photoId: string) => void
  onView?: (photo: Photo) => void
  onDelete?: (photo: Photo) => void
  onToggleSelection?: (photoId: string) => void // Para seleção múltipla (dono)
  isSelected?: boolean
  showActions?: boolean
  isPurchasedView?: boolean
  isOwner?: boolean // Se o usuário é o dono do álbum
  isInCart?: boolean // Se a foto está no carrinho
}

export function PhotoCard({
  photo,
  onSelect,
  onDeselect,
  onView,
  onDelete,
  onToggleSelection,
  isSelected = false,
  showActions = true,
  isPurchasedView = false,
  isOwner = false,
  isInCart = false,
}: PhotoCardProps) {
  const [isHovered, setIsHovered] = useState(false)
  const [imageError, setImageError] = useState(false)
  const [imageSrc, setImageSrc] = useState<string>(photo.thumbnailUrl || "/placeholder.svg")
  const isProcessing =
    photo.processingStatus === "pending" || photo.processingStatus === "processing"
  const hasDisplayImage = Boolean(
    (photo.thumbnailUrl &&
      photo.thumbnailUrl !== "/placeholder.svg" &&
      (photo.thumbnailUrl.startsWith("http") || photo.thumbnailUrl.startsWith("blob:"))) ||
      (photo.originalUrl &&
        photo.originalUrl !== "/placeholder.svg" &&
        (photo.originalUrl.startsWith("http") || photo.originalUrl.startsWith("blob:")))
  )
  const showProcessingPlaceholder = isProcessing && !hasDisplayImage

  // Reset imageSrc quando photo muda
  useEffect(() => {
    const pick =
      photo.thumbnailUrl &&
      !photo.thumbnailUrl.startsWith("s3://") &&
      (photo.thumbnailUrl.startsWith("http") || photo.thumbnailUrl.startsWith("blob:"))
        ? photo.thumbnailUrl
        : photo.originalUrl &&
            !photo.originalUrl.startsWith("s3://") &&
            (photo.originalUrl.startsWith("http") || photo.originalUrl.startsWith("blob:"))
          ? photo.originalUrl
          : null
    if (pick) {
      setImageSrc(pick)
      setImageError(false)
    } else {
      setImageSrc("/placeholder.svg")
    }
  }, [photo.thumbnailUrl, photo.originalUrl])

  const handleClick = () => {
    // Ao clicar na foto, apenas visualizar
    if (onView) {
      onView(photo)
    }
  }

  const handleImageError = () => {
    // Se a imagem falhar ao carregar, tentar usar watermark_url como fallback
    if (!imageError && photo.originalUrl && photo.originalUrl !== imageSrc) {
      setImageSrc(photo.originalUrl)
      setImageError(true) // Marcar como erro para não tentar novamente
    } else {
      // Se já tentou fallback ou não tem, usar placeholder
      setImageSrc("/placeholder.svg")
      setImageError(true)
    }
  }

  const handleSelect = (e: React.MouseEvent) => {
    e.stopPropagation()
    // Se tiver onToggleSelection (dono ou seleção para carrinho/remoção), usar
    // Isso permite selecionar tanto para adicionar quanto para remover do carrinho
    if (onToggleSelection) {
      onToggleSelection(photo.id)
      return
    }
    // Se já está selecionada, remover. Senão, adicionar
    if (isSelected && onDeselect) {
      onDeselect(photo.id)
    } else if (onSelect && !photo.isPurchased) {
      onSelect(photo)
    }
  }

  const handleDelete = (e: React.MouseEvent) => {
    e.stopPropagation()
    if (onDelete) {
      onDelete(photo)
    }
  }

  return (
    <div
      className={`group relative cursor-pointer overflow-hidden transition-all ${
        isSelected && !isInCart ? "ring-2 ring-brand" : ""
      } ${isInCart ? "ring-2 ring-brand/50" : ""} sm:border sm:border-border sm:bg-card sm:rounded-lg sm:min-h-[200px]`}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onClick={handleClick}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div 
        className="relative aspect-square min-h-[120px] sm:min-h-[180px] overflow-hidden" 
        onContextMenu={(e) => e.preventDefault()}
        onClick={handleClick}
      >
        <Image
          src={imageSrc}
          alt="Foto do álbum"
          fill
          className={`object-cover object-top transition-transform duration-300 group-hover:scale-105 cursor-pointer select-none ${
            isInCart ? "opacity-75" : ""
          } ${showProcessingPlaceholder ? "opacity-40" : ""}`}
          sizes="(max-width: 640px) 33vw, (max-width: 1024px) 33vw, (max-width: 1280px) 25vw, 20vw"
          onContextMenu={(e) => e.preventDefault()}
          draggable={false}
          priority={false}
          onClick={handleClick}
          onDragStart={(e) => e.preventDefault()}
          onError={handleImageError}
          unoptimized={shouldUseUnoptimizedImage(imageSrc)}
        />

        {showProcessingPlaceholder && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-muted/50 pointer-events-none">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            <span className="text-xs text-muted-foreground">Processando…</span>
          </div>
        )}
        
        {/* Overlay quando está no carrinho */}
        {isInCart && (
          <div className="absolute inset-0 bg-brand/20 pointer-events-none" />
        )}

        {/* Área de seleção ampliada (canto inferior esquerdo) — clique aqui não abre a prévia */}
        {!photo.isPurchased && !isPurchasedView && (
          <button
            type="button"
            role="checkbox"
            aria-checked={isSelected}
            aria-label={isSelected ? "Desmarcar foto" : "Selecionar foto"}
            data-testid="photo-card-select"
            className="absolute bottom-0 left-0 z-20 flex h-14 w-14 items-end justify-start p-1.5 sm:h-16 sm:w-16 sm:p-2 touch-manipulation"
            onClick={handleSelect}
            onContextMenu={(e) => e.stopPropagation()}
          >
            <span
              className={cn(
                "flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-md border-2 transition-all shadow-md",
                isInCart
                  ? isSelected
                    ? "bg-brand border-brand"
                    : "bg-background/95 border-border"
                  : isSelected
                    ? "bg-brand border-brand"
                    : "bg-background/95 border-border"
              )}
            >
              {isSelected && (
                <Check className="h-4 w-4 sm:h-5 sm:w-5 text-white" strokeWidth={3} />
              )}
            </span>
          </button>
        )}

        {/* Purchased badge */}
        {photo.isPurchased && !isPurchasedView && (
          <Badge className="absolute left-2 top-2 bg-success text-success-foreground">
            Comprada
          </Badge>
        )}

        {typeof photo.matchConfidence === "number" && (
          <Badge
            className={cn(
              "absolute right-2 top-2 text-[10px] sm:text-xs",
              photo.matchConfidence >= 70
                ? "bg-success text-success-foreground"
                : photo.matchConfidence >= 55
                  ? "bg-brand text-white"
                  : "bg-amber-500 text-white"
            )}
          >
            {Math.round(photo.matchConfidence)}%
          </Badge>
        )}

        {photo.folderName && (
          <Badge className="absolute left-2 top-2 max-w-[85%] truncate bg-background/90 text-foreground text-[10px] sm:text-xs">
            {photo.folderName}
          </Badge>
        )}

          {/* Hover overlay - apenas para ações do dono */}
          {isOwner && (isHovered || showActions) && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center gap-2 bg-background/60 opacity-0 transition-opacity group-hover:opacity-100">
              <div
                className="pointer-events-auto flex gap-2"
                onClick={(e) => e.stopPropagation()}
              >
                <Button size="icon" variant="secondary" onClick={(e) => { e.stopPropagation(); if (onView) onView(photo); }}>
                  <Eye className="h-4 w-4" />
                </Button>
                <Button
                  size="icon"
                  variant="destructive"
                  onClick={handleDelete}
                  className="bg-destructive/80 hover:bg-destructive"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
      </div>

      {/* Price tag - não mostrar para o dono */}
      {!photo.isPurchased && !isPurchasedView && !isOwner && (
        <div className="absolute bottom-2 right-2 rounded-md bg-background/90 px-2 py-1 text-sm font-medium z-10">
          R$ {photo.price.toFixed(2)}
        </div>
      )}
    </div>
  )
}
