"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Calendar, MapPin, User, ExternalLink, Pencil, Share2, Trash2 } from "lucide-react"
import type { Album } from "@/lib/types"
import { getCategoryLabel } from "@/lib/album-categories"
import { ALBUM_DEFAULT_COVER_IMAGE } from "@/lib/api/albums"
import { AlbumCoverMedia } from "@/components/album-cover-media"
import { cn } from "@/lib/utils"

export interface AlbumCardProps {
  album: Album
  /** Ações de gestão (ex.: meus álbuns / dashboard). Só os ícones com callback são mostrados. */
  onEditAlbum?: () => void
  onShareAlbum?: () => void
  onDeleteAlbum?: () => void
}

export function AlbumCard({
  album,
  onEditAlbum,
  onShareAlbum,
  onDeleteAlbum,
}: AlbumCardProps) {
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

  const goToAlbum = () => {
    router.push(`/album/${album.id}`)
  }

  const hasSecondaryActions = Boolean(onEditAlbum || onShareAlbum || onDeleteAlbum)

  const categoryLabel = getCategoryLabel(album.category)
  const photographerDisplay = (album.photographerName || album.photographerSlug || "").trim()

  return (
    <Card className="group gap-0 overflow-hidden rounded-2xl border border-border/80 bg-card p-0 shadow-sm transition-all hover:border-brand/40 hover:shadow-lg">
      {/* Quadrado: largura ≈ altura — clique abre o álbum (uploads continuam dentro do álbum) */}
      <div
        role="link"
        tabIndex={0}
        aria-label={`Abrir álbum: ${album.name}`}
        className="relative aspect-square w-full min-h-0 cursor-pointer overflow-hidden outline-none transition-shadow focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        onClick={goToAlbum}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault()
            goToAlbum()
          }
        }}
      >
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

        {/* Fotógrafo — pill claro, canto superior esquerdo (estilo concorrente) */}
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

        {/* Texto só visual: cliques passam para abrir o álbum (exceto link do fotógrafo) */}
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

      {/* Rodapé: destaque “Ver detalhes” (laranja) + ícones opcionais */}
      <footer
        className="flex flex-wrap items-stretch gap-2 border-t border-border bg-card px-3 py-3 sm:gap-2.5 sm:px-4"
        onClick={(e) => e.stopPropagation()}
      >
        <Button
          type="button"
          variant="default"
          className={cn(
            "h-11 min-h-11 shrink-0 gap-2 rounded-xl bg-brand px-4 font-medium text-brand-foreground shadow-none hover:bg-brand/90 sm:h-12",
            hasSecondaryActions ? "min-w-0 flex-[1_1_58%] sm:flex-[1_1_60%]" : "w-full flex-1",
          )}
          onClick={goToAlbum}
        >
          <ExternalLink className="h-4 w-4 shrink-0 opacity-95" aria-hidden />
          Ver detalhes
        </Button>
        {hasSecondaryActions ? (
          <div className="flex min-w-0 flex-[1_1_auto] justify-end gap-2 sm:shrink-0">
            {onEditAlbum ? (
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="h-11 w-11 shrink-0 rounded-xl border-border bg-muted/40 text-foreground shadow-sm hover:bg-muted sm:h-12 sm:w-12"
                aria-label="Editar álbum"
                onClick={(e) => {
                  e.stopPropagation()
                  onEditAlbum()
                }}
              >
                <Pencil className="h-4 w-4" />
              </Button>
            ) : null}
            {onShareAlbum ? (
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="h-11 w-11 shrink-0 rounded-xl border-border bg-muted/40 text-foreground shadow-sm hover:bg-muted sm:h-12 sm:w-12"
                aria-label="Partilhar álbum"
                onClick={(e) => {
                  e.stopPropagation()
                  onShareAlbum()
                }}
              >
                <Share2 className="h-4 w-4" />
              </Button>
            ) : null}
            {onDeleteAlbum ? (
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="h-11 w-11 shrink-0 rounded-xl border-border bg-muted/40 text-destructive shadow-sm hover:bg-destructive/10 sm:h-12 sm:w-12"
                aria-label="Excluir álbum"
                onClick={(e) => {
                  e.stopPropagation()
                  onDeleteAlbum()
                }}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            ) : null}
          </div>
        ) : null}
      </footer>
    </Card>
  )
}
