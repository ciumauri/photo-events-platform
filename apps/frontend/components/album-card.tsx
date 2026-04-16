"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Calendar, MapPin, User } from "lucide-react"
import type { Album } from "@/lib/types"
import { getCategoryLabel } from "@/lib/album-categories"
import { ALBUM_DEFAULT_COVER_IMAGE } from "@/lib/api/albums"
import { AlbumCoverMedia } from "@/components/album-cover-media"

interface AlbumCardProps {
  album: Album
}

export function AlbumCard({ album }: AlbumCardProps) {
  const router = useRouter()
  const [formattedDateShort, setFormattedDateShort] = useState<string>("")

  useEffect(() => {
    const d = new Date(album.date)
    setFormattedDateShort(
      new Intl.DateTimeFormat("pt-BR", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      }).format(d),
    )
  }, [album.date])

  const handleCardClick = () => {
    router.push(`/album/${album.id}`)
  }

  const categoryLabel = getCategoryLabel(album.category)
  const photographerDisplay = (album.photographerName || album.photographerSlug || "").trim()

  return (
    <Card
      className="group cursor-pointer gap-0 overflow-hidden rounded-2xl border border-border/80 bg-card p-0 shadow-sm transition-all hover:border-brand/40 hover:shadow-lg"
      onClick={handleCardClick}
      role="link"
      tabIndex={0}
      aria-label={`Abrir álbum: ${album.name}`}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault()
          handleCardClick()
        }
      }}
    >
      <div className="relative aspect-square w-full min-h-0 overflow-hidden outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background">
        <AlbumCoverMedia
          src={album.coverImage || ALBUM_DEFAULT_COVER_IMAGE}
          alt={album.name}
          imageClassName="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
        />

        <div
          className="pointer-events-none absolute inset-0 z-1 bg-linear-to-t from-black/80 via-black/35 to-black/25"
          aria-hidden
        />

        <Link
          href={`/${album.photographerSlug}`}
          onClick={(e) => e.stopPropagation()}
          className="pointer-events-auto absolute left-4 top-4 z-30 flex max-w-[min(100%-2rem,calc(100%-5rem))] items-center gap-2 rounded-lg border border-border/20 bg-white/95 px-2 py-1.5 text-[#282F3D] shadow-sm transition-colors hover:bg-white dark:border-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-50"
        >
          <span className="relative flex h-5 w-5 shrink-0 overflow-hidden rounded-md bg-zinc-200 dark:bg-zinc-300">
            {album.photographerBadgeUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={album.photographerBadgeUrl}
                alt=""
                className="h-full w-full object-cover"
              />
            ) : (
              <User className="m-auto h-3 w-3 text-zinc-600" strokeWidth={2} aria-hidden />
            )}
          </span>
          <p className="truncate text-left text-xs font-medium leading-5">{photographerDisplay}</p>
        </Link>

        {categoryLabel ? (
          <Badge className="absolute bottom-4 right-4 z-30 border-0 bg-brand px-2 py-1 text-[11px] font-medium text-white shadow-sm">
            {categoryLabel}
          </Badge>
        ) : null}

        <div className="pointer-events-none absolute inset-0 z-2 flex flex-col p-5 sm:p-6">
          <div className="flex flex-1 flex-col justify-end">
            <h3 className="text-balance text-xl font-semibold leading-snug text-white sm:text-2xl sm:leading-9">
              <span className="line-clamp-3 tracking-tight">{album.name}</span>
            </h3>
          </div>
          <div className="mt-3 flex flex-col gap-1.5 text-white">
            <div className="flex w-full items-center gap-2">
              <MapPin className="h-4 w-4 shrink-0 opacity-90" aria-hidden />
              <p className="truncate text-sm font-medium leading-6 sm:text-[14px] sm:leading-6">
                {album.location}
              </p>
            </div>
            <div className="flex w-full items-center gap-2">
              <Calendar className="h-4 w-4 shrink-0 opacity-90" aria-hidden />
              <p className="text-sm font-medium leading-6 sm:text-[14px] sm:leading-6">
                {formattedDateShort}
              </p>
            </div>
          </div>
        </div>
      </div>
    </Card>
  )
}
