"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import Image from "next/image"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Calendar, MapPin, ImageIcon, User } from "lucide-react"
import type { Album } from "@/lib/types"
import { getCategoryLabel } from "@/lib/album-categories"
import { ALBUM_DEFAULT_COVER_IMAGE } from "@/lib/api/albums"

interface AlbumCardProps {
  album: Album
}

export function AlbumCard({ album }: AlbumCardProps) {
  const router = useRouter()
  const [formattedDate, setFormattedDate] = useState<string>("")
  const [coverSrc, setCoverSrc] = useState(
    () => album.coverImage || ALBUM_DEFAULT_COVER_IMAGE,
  )

  useEffect(() => {
    const date = new Date(album.date)
    const formatted = new Intl.DateTimeFormat("pt-BR", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }).format(date)
    setFormattedDate(formatted)
  }, [album.date])

  useEffect(() => {
    setCoverSrc(album.coverImage || ALBUM_DEFAULT_COVER_IMAGE)
  }, [album.coverImage, album.id])

  const handleCardClick = () => {
    router.push(`/album/${album.id}`)
  }

  const categoryLabel = getCategoryLabel(album.category)

  return (
    <Card
      className="group overflow-hidden border-border bg-card transition-all hover:border-brand/50 hover:shadow-lg cursor-pointer"
      onClick={handleCardClick}
      role="link"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") handleCardClick()
      }}
    >
        <div className="relative aspect-16/10 overflow-hidden bg-secondary">
          <Image
            src={coverSrc}
            alt={album.name}
            fill
            className="object-cover transition-transform duration-300 group-hover:scale-105"
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
            onError={() => setCoverSrc(ALBUM_DEFAULT_COVER_IMAGE)}
          />
          
          {/* Overlay escuro gradiente na parte inferior para legibilidade */}
          <div className="absolute inset-0 bg-linear-to-t from-black/90 via-black/60 to-transparent" />
          
          {/* Badge de categoria no canto superior esquerdo */}
          {categoryLabel ? (
            <Badge className="absolute left-1.5 top-1.5 bg-background/95 text-foreground border border-border shadow-sm text-[10px] px-1.5 py-0.5 z-10">
              {categoryLabel}
            </Badge>
          ) : null}
          
          {/* Nome do fotógrafo no canto superior direito */}
          <Link
            href={`/${album.photographerSlug}`}
            onClick={(e) => e.stopPropagation()}
            className="absolute right-1.5 top-1.5 z-10"
          >
            <Badge className="bg-background/95 text-foreground border border-border shadow-sm text-[10px] px-1.5 py-0.5 hover:bg-background transition-colors">
              <User className="h-2.5 w-2.5 shrink-0 mr-0.5" />
              <span className="line-clamp-1">{album.photographerSlug}</span>
            </Badge>
          </Link>
          
          {/* Título e badge de preço sobre a imagem */}
          <div className="absolute inset-0 flex flex-col justify-end p-2.5">
            <h3 className="line-clamp-2 text-sm font-semibold text-white leading-tight mb-1.5">
              {album.name}
            </h3>
            <Badge className="bg-brand text-white border-0 shadow-sm text-[11px] px-2.5 py-0.5 rounded-full w-fit">
              R$ {album.pricePerPhoto.toFixed(2)}/foto
            </Badge>
          </div>
        </div>

        <CardContent className="p-0 pt-1 -mt-3">
          {/* Informações em badges/chips */}
          <div className="flex flex-wrap items-center gap-1 px-2 pb-2">
            <Badge
              variant="secondary"
              className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10.5px] border border-border bg-secondary/50"
            >
              <Calendar className="h-2.5 w-2.5 shrink-0" />
              <span>{formattedDate}</span>
            </Badge>
            <Badge
              variant="secondary"
              className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10.5px] border border-border bg-secondary/50 max-w-full"
            >
              <MapPin className="h-2.5 w-2.5 shrink-0" />
              <span className="line-clamp-1">{album.location}</span>
            </Badge>
            <Badge
              variant="secondary"
              className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10.5px] border border-border bg-secondary/50"
            >
              <ImageIcon className="h-2.5 w-2.5 shrink-0" />
              <span>{album.totalPhotos} fotos</span>
            </Badge>
          </div>
        </CardContent>
      </Card>
  )
}
