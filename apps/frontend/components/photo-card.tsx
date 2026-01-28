"use client"

import React from "react"

import { useState } from "react"
import Image from "next/image"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Check, ShoppingCart, Download, Share2, Eye, Trash2 } from "lucide-react"
import type { Photo } from "@/lib/types"

interface PhotoCardProps {
  photo: Photo
  onSelect?: (photo: Photo) => void
  onView?: (photo: Photo) => void
  onDelete?: (photo: Photo) => void
  isSelected?: boolean
  showActions?: boolean
  isPurchasedView?: boolean
  isOwner?: boolean // Se o usuário é o dono do evento
}

export function PhotoCard({
  photo,
  onSelect,
  onView,
  onDelete,
  isSelected = false,
  showActions = true,
  isPurchasedView = false,
  isOwner = false,
}: PhotoCardProps) {
  const [isHovered, setIsHovered] = useState(false)

  const handleClick = () => {
    // Ao clicar na foto, apenas visualizar
    if (onView) {
      onView(photo)
    }
  }

  const handleSelect = (e: React.MouseEvent) => {
    e.stopPropagation()
    // Adicionar ao carrinho ao clicar no botão de carrinho
    if (onSelect && !photo.isPurchased) {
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
    <Card
      className={`group relative min-h-[200px] cursor-pointer overflow-hidden border-border bg-card transition-all ${
        isSelected ? "ring-2 ring-accent" : "hover:border-accent/50"
      }`}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onClick={handleClick}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className="relative aspect-square min-h-[200px] overflow-hidden" onContextMenu={(e) => e.preventDefault()}>
        <Image
          src={photo.thumbnailUrl || "/placeholder.svg"}
          alt="Foto do evento"
          fill
          className="object-cover transition-transform duration-300 group-hover:scale-105"
          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, (max-width: 1280px) 30vw, 25vw"
          onContextMenu={(e) => e.preventDefault()}
          draggable={false}
        />

        {/* Watermark overlay for unpurchased photos */}
        {!photo.isPurchased && !isPurchasedView && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="rotate-[-30deg] select-none text-4xl font-bold uppercase tracking-widest text-foreground/20">
              Registraaê
            </div>
          </div>
        )}

        {/* Selection indicator */}
        {isSelected && (
          <div className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-accent">
            <Check className="h-4 w-4 text-accent-foreground" />
          </div>
        )}

        {/* Purchased badge */}
        {photo.isPurchased && !isPurchasedView && (
          <Badge className="absolute left-2 top-2 bg-success text-success-foreground">
            Comprada
          </Badge>
        )}

          {/* Hover overlay */}
          {(isHovered || showActions) && (
            <div className="absolute inset-0 flex items-center justify-center gap-2 bg-background/60 opacity-0 transition-opacity group-hover:opacity-100" onClick={(e) => e.stopPropagation()}>
              <Button size="icon" variant="secondary" onClick={(e) => { e.stopPropagation(); if (onView) onView(photo); }}>
                <Eye className="h-4 w-4" />
              </Button>
              {!photo.isPurchased && !isPurchasedView && (
                <Button
                  size="icon"
                  variant={isSelected ? "default" : "secondary"}
                  onClick={handleSelect}
                >
                  <ShoppingCart className="h-4 w-4" />
                </Button>
              )}
              {isOwner && (
                <Button
                  size="icon"
                  variant="destructive"
                  onClick={handleDelete}
                  className="bg-destructive/80 hover:bg-destructive"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              )}
              {(photo.isPurchased || isPurchasedView) && (
                <>
                  <Button size="icon" variant="secondary" onClick={(e) => e.stopPropagation()}>
                    <Download className="h-4 w-4" />
                  </Button>
                  <Button size="icon" variant="secondary" onClick={(e) => e.stopPropagation()}>
                    <Share2 className="h-4 w-4" />
                  </Button>
                </>
              )}
            </div>
          )}
      </div>

      {/* Price tag */}
      {!photo.isPurchased && !isPurchasedView && (
        <div className="absolute bottom-2 right-2 rounded-md bg-background/90 px-2 py-1 text-sm font-medium">
          R$ {photo.price.toFixed(2)}
        </div>
      )}
    </Card>
  )
}
