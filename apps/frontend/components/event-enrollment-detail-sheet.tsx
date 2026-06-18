"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import {
  Calendar,
  Camera,
  CheckCircle2,
  ChevronRight,
  FolderOpen,
  Loader2,
  MapPin,
  ScanFace,
  Shirt,
  Upload,
  Wallet,
} from "lucide-react"
import { AlbumCoverMedia } from "@/components/album-cover-media"
import { ALBUM_DEFAULT_COVER_IMAGE } from "@/lib/api/albums"
import { fetchEventAlbums, type Event } from "@/lib/api/events"
import {
  enrollmentStatusBadgeClass,
  enrollmentStatusLabel,
  type EnrollmentStatus,
} from "@/lib/api/event-enrollments"
import { getCategoryLabel, fetchAlbumCategoryOptions } from "@/lib/album-categories"
import type { Album } from "@/lib/types"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { useAuth } from "@/lib/contexts/auth-context"
import { isEventOrganizer } from "@/lib/event-organizer"
import { eventPriceLabel } from "@/lib/event-pricing"
import { cn } from "@/lib/utils"

const PLATFORM_FEE_PERCENT = 10
const JPEG_MAX_MB = 4

function parseDescriptionBullets(description: string): string[] {
  if (!description.trim()) return []
  return description
    .split(/\n/)
    .map((line) => line.replace(/^\*\s*/, "").trim())
    .filter(Boolean)
}

function formatEventDateTime(start: Date, end?: Date | null): string {
  const datePart = start.toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  })
  const startTime = start.toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  })
  if (end) {
    const endTime = end.toLocaleTimeString("pt-BR", {
      hour: "2-digit",
      minute: "2-digit",
    })
    return `${datePart} — ${startTime} às ${endTime}`
  }
  return `${datePart} — ${startTime}`
}

function formatPriceBrl(value: number): string {
  return value.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

function albumPriceLabel(album: Album): string {
  if (album.allowFreeDownload) return "Download gratuito"
  if (album.pricePerPhoto != null) {
    return `Venda a R$ ${formatPriceBrl(album.pricePerPhoto)} por foto`
  }
  return "Preço a definir"
}

interface EventEnrollmentDetailSheetProps {
  event: Event | null
  open: boolean
  onOpenChange: (open: boolean) => void
  enrollmentStatus?: EnrollmentStatus | null
  enrolling: boolean
  onEnroll: () => void
}

export function EventEnrollmentDetailSheet({
  event,
  open,
  onOpenChange,
  enrollmentStatus = null,
  enrolling,
  onEnroll,
}: EventEnrollmentDetailSheetProps) {
  const { user } = useAuth()
  const [albums, setAlbums] = useState<Album[]>([])
  const [loadingAlbums, setLoadingAlbums] = useState(false)

  useEffect(() => {
    if (!open || !event) {
      setAlbums([])
      return
    }
    let cancelled = false
    setLoadingAlbums(true)
    void fetchAlbumCategoryOptions().catch(() => {})
    const includeFolders = enrollmentStatus === "APPROVED"
    fetchEventAlbums(event.id, includeFolders)
      .then((data) => {
        if (!cancelled) setAlbums(data)
      })
      .catch(() => {
        if (!cancelled) setAlbums([])
      })
      .finally(() => {
        if (!cancelled) setLoadingAlbums(false)
      })
    return () => {
      cancelled = true
    }
  }, [open, event, enrollmentStatus])

  const rootAlbums = useMemo(
    () => albums.filter((a) => !a.parentAlbumId),
    [albums],
  )
  const foldersByAlbum = useMemo(() => {
    const map: Record<string, Album[]> = {}
    for (const album of albums) {
      if (album.parentAlbumId) {
        if (!map[album.parentAlbumId]) map[album.parentAlbumId] = []
        map[album.parentAlbumId].push(album)
      }
    }
    return map
  }, [albums])

  if (!event) return null

  const bullets = parseDescriptionBullets(event.description)
  const categorySlug =
    rootAlbums[0]?.category || event.categorySlug || event.category
  const categoryLabel = categorySlug ? getCategoryLabel(categorySlug) : ""
  const photographerShare = 100 - PLATFORM_FEE_PERCENT
  const isOrganizer = isEventOrganizer(user?.id, event)
  const summaryPriceLabel = eventPriceLabel(event)
  const isEnrolled =
    enrollmentStatus === "PENDING" || enrollmentStatus === "APPROVED"
  const isApproved = enrollmentStatus === "APPROVED"
  const isPending = enrollmentStatus === "PENDING"

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="flex w-full flex-col overflow-y-auto sm:max-w-lg">
        <SheetHeader className="sr-only">
          <SheetTitle>{event.name}</SheetTitle>
          <SheetDescription>Detalhes do evento para inscrição</SheetDescription>
        </SheetHeader>

        <div className="relative -mx-6 -mt-6 aspect-square overflow-hidden bg-secondary">
          <AlbumCoverMedia
            src={event.coverImage || ALBUM_DEFAULT_COVER_IMAGE}
            alt={event.name}
            imageClassName="object-contain"
          />
        </div>

        <div className="mt-4 space-y-5 pb-6">
          {categoryLabel ? (
            <Badge variant="secondary" className="text-xs">
              {categoryLabel}
            </Badge>
          ) : null}

          <div>
            <h2 className="text-xl font-semibold leading-tight">{event.name}</h2>
            {event.organizerName || event.organizerSlug ? (
              <p className="mt-1 text-sm text-muted-foreground">
                Organização: {event.organizerName || event.organizerSlug}
              </p>
            ) : null}
          </div>

          {bullets.length > 0 ? (
            <ul className="space-y-2 text-sm text-muted-foreground">
              {bullets.map((item) => (
                <li key={item} className="flex gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-muted-foreground/60" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          ) : null}

          <div className="space-y-2 text-sm">
            {event.location ? (
              <p className="flex items-start gap-2 text-muted-foreground">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0" />
                {event.location}
              </p>
            ) : null}
            <p className="flex items-start gap-2 text-muted-foreground">
              <Calendar className="mt-0.5 h-4 w-4 shrink-0" />
              {formatEventDateTime(event.startDate, event.endDate)}
            </p>
            {summaryPriceLabel ? (
              <p className="flex items-start gap-2 text-muted-foreground">
                <Wallet className="mt-0.5 h-4 w-4 shrink-0" />
                {summaryPriceLabel}
              </p>
            ) : null}
          </div>

          <div className="space-y-2 rounded-lg border p-3">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              {isApproved ? "Álbuns e pastas" : "Álbuns e preços"}
            </p>
            {loadingAlbums ? (
              <div className="flex justify-center py-3">
                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              </div>
            ) : rootAlbums.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                O organizador ainda não cadastrou álbuns neste evento.
              </p>
            ) : isApproved ? (
              <ul className="space-y-3">
                {rootAlbums.map((album) => {
                  const folders = foldersByAlbum[album.id] ?? []
                  return (
                    <li key={album.id} className="space-y-2">
                      <Link
                        href={`/album/${album.id}`}
                        onClick={() => onOpenChange(false)}
                        className="flex items-center gap-2 rounded-md border p-2.5 text-sm transition-colors hover:bg-muted/50"
                      >
                        <Camera className="h-4 w-4 shrink-0 text-primary" />
                        <span className="min-w-0 flex-1 font-medium">{album.name}</span>
                        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                      </Link>
                      {folders.length > 0 ? (
                        <ul className="ml-2 space-y-1 border-l border-border pl-3">
                          {folders.map((folder) => (
                            <li key={folder.id}>
                              <Link
                                href={`/album/${folder.id}`}
                                onClick={() => onOpenChange(false)}
                                className="flex items-center gap-2 rounded-md p-2 text-sm text-muted-foreground transition-colors hover:bg-muted/50 hover:text-foreground"
                              >
                                <FolderOpen className="h-4 w-4 shrink-0" />
                                <span className="min-w-0 flex-1 truncate">
                                  {folder.name} · {folder.date.toLocaleDateString("pt-BR")}
                                </span>
                                <ChevronRight className="h-4 w-4 shrink-0" />
                              </Link>
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </li>
                  )
                })}
              </ul>
            ) : (
              <ul className="space-y-2">
                {rootAlbums.map((album) => (
                  <li key={album.id} className="flex items-start gap-2 text-sm">
                    <Camera className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    <span>
                      <span className="font-medium">{album.name}</span>
                      <span className="text-muted-foreground"> — {albumPriceLabel(album)}</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <ul className="space-y-2 text-sm">
            <li className="flex items-center gap-2">
              <ScanFace className="h-4 w-4 shrink-0 text-primary" />
              Reconhecimento facial
            </li>
            <li className="flex items-center gap-2 text-muted-foreground">
              <Shirt className="h-4 w-4 shrink-0" />
              Consulte as regras do organizador na descrição acima
            </li>
            <li className="flex items-center gap-2 text-muted-foreground">
              <Camera className="h-4 w-4 shrink-0" />
              Padrão ideal: JPEG de até {JPEG_MAX_MB}MB por foto
            </li>
          </ul>

          <div className="rounded-lg border p-3 text-sm">
            <p className="mb-2 flex items-center gap-2 font-medium">
              <Wallet className="h-4 w-4" />
              Comissão
            </p>
            <div className="grid grid-cols-2 gap-2 text-muted-foreground">
              <span>Plataforma ({PLATFORM_FEE_PERCENT}%)</span>
              <span className="text-right">Fotógrafo ({photographerShare}%)</span>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              Repasse líquido após a comissão da plataforma sobre cada venda.
            </p>
          </div>

          {!isEnrolled ? (
            <div className="rounded-lg border border-green-200 bg-green-50 p-3 dark:border-green-900 dark:bg-green-950/30">
              <p className="flex items-center gap-2 text-sm font-medium text-green-800 dark:text-green-200">
                <CheckCircle2 className="h-4 w-4" />
                {event.acceptsEnrollments ? "Inscrições abertas" : "Inscrições fechadas"}
              </p>
              {event.endDate ? (
                <p className="mt-1 text-xs text-green-700 dark:text-green-300">
                  Prazo sugerido: até {event.endDate.toLocaleDateString("pt-BR")}
                </p>
              ) : null}
            </div>
          ) : isPending ? (
            <div className="rounded-lg border border-amber-500/20 bg-amber-500/5 px-3 py-2.5 text-sm text-amber-900 dark:text-amber-100">
              {enrollmentStatusLabel("PENDING")} — aguarde a aprovação do organizador para enviar
              fotos.
            </div>
          ) : (
            <div className="rounded-lg border border-green-200 bg-green-50 p-3 dark:border-green-900 dark:bg-green-950/30">
              <p className="flex items-center gap-2 text-sm font-medium text-green-800 dark:text-green-200">
                <CheckCircle2 className="h-4 w-4" />
                Inscrição aprovada — escolha o álbum ou a pasta abaixo para enviar fotos.
              </p>
            </div>
          )}

          {isOrganizer ? (
            <Button className="w-full" asChild>
              <Link href={`/meus-eventos/${event.id}`}>Gerenciar evento</Link>
            </Button>
          ) : isApproved ? (
            rootAlbums.length === 1 &&
            (foldersByAlbum[rootAlbums[0].id] ?? []).length === 0 ? (
              <Button className="w-full" asChild>
                <Link href={`/album/${rootAlbums[0].id}`} onClick={() => onOpenChange(false)}>
                  <Upload className="mr-2 h-4 w-4" />
                  Abrir álbum e enviar fotos
                </Link>
              </Button>
            ) : (
              <Button className="w-full" variant="secondary" asChild>
                <Link href="/eventos?tab=enviar" onClick={() => onOpenChange(false)}>
                  <Upload className="mr-2 h-4 w-4" />
                  Ir para envio de fotos
                </Link>
              </Button>
            )
          ) : isPending ? (
            <Badge
              variant="outline"
              className={cn(
                "w-full justify-center border py-2",
                enrollmentStatusBadgeClass("PENDING"),
              )}
            >
              {enrollmentStatusLabel("PENDING")}
            </Badge>
          ) : event.acceptsEnrollments ? (
            <Button className="w-full" disabled={enrolling} onClick={onEnroll}>
              {enrolling ? <Loader2 className="h-4 w-4 animate-spin" /> : "Realizar inscrição"}
            </Button>
          ) : (
            <Button className="w-full" disabled>
              Inscrições fechadas
            </Button>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}
