"use client"

import React, { useState, useEffect } from "react"
import Image from "next/image"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Check, ShoppingCart, Download, Share2, Eye, Trash2, Sparkles } from "lucide-react"
import { cn } from "@/lib/utils"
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

  // Reset imageSrc quando photo muda
  useEffect(() => {
    if (photo.thumbnailUrl && !photo.thumbnailUrl.startsWith("s3://")) {
      setImageSrc(photo.thumbnailUrl)
      setImageError(false)
    } else {
      setImageSrc("/placeholder.svg")
    }
  }, [photo.thumbnailUrl])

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
        isSelected && !isInCart ? "ring-2 ring-accent" : ""
      } ${isInCart ? "ring-2 ring-orange-500/50" : ""} sm:border sm:border-border sm:bg-card sm:rounded-lg sm:min-h-[200px]`}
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
          className={`object-cover transition-transform duration-300 group-hover:scale-105 cursor-pointer select-none ${
            isInCart ? "opacity-75" : ""
          }`}
          sizes="(max-width: 640px) 33vw, (max-width: 1024px) 33vw, (max-width: 1280px) 25vw, 20vw"
          onContextMenu={(e) => e.preventDefault()}
          draggable={false}
          priority={false}
          onClick={handleClick}
          onDragStart={(e) => e.preventDefault()}
          onError={handleImageError}
          unoptimized={imageSrc.startsWith("http") && !imageSrc.includes("localhost")}
        />
        
        {/* Overlay alaranjado quando está no carrinho */}
        {isInCart && (
          <div className="absolute inset-0 bg-orange-500/20 pointer-events-none" />
        )}

        {/* Checkbox para seleção - sempre visível e clicável */}
        {!photo.isPurchased && !isPurchasedView && (
          <div
            className={cn(
              "absolute bottom-2 left-2 flex h-6 w-6 items-center justify-center rounded border-2 transition-all z-10 shadow-sm cursor-pointer",
              isInCart
                ? isSelected
                  ? "bg-orange-500 border-orange-500"
                  : "bg-background/95 border-border hover:border-orange-500/50"
                : isSelected
                ? "bg-accent border-accent"
                : "bg-background/95 border-border hover:border-accent/50"
            )}
            onClick={handleSelect}
            onContextMenu={(e) => e.stopPropagation()}
          >
            {/* Mostrar check se estiver selecionada */}
            {isSelected && (
              <Check className={cn(
                "h-4 w-4 font-bold",
                isInCart ? "text-white" : "text-accent-foreground"
              )} />
            )}
          </div>
        )}

        {/* Purchased badge */}
        {photo.isPurchased && !isPurchasedView && (
          <Badge className="absolute left-2 top-2 bg-success text-success-foreground">
            Comprada
          </Badge>
        )}

        {/* AI Processed badge */}
        {photo.ai_processed && (
          <Badge className="absolute right-2 top-2 bg-gradient-to-r from-purple-500 to-pink-500 text-white flex items-center gap-1">
            <Sparkles className="h-3 w-3" />
            IA
          </Badge>
        )}

          {/* Hover overlay - apenas para ações do dono */}
          {isOwner && (isHovered || showActions) && (
            <div className="absolute inset-0 flex items-center justify-center gap-2 bg-background/60 opacity-0 transition-opacity group-hover:opacity-100" onClick={(e) => e.stopPropagation()}>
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
