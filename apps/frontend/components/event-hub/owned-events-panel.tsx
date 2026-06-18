"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { Calendar, Loader2, MapPin, Plus, Tag } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { AlbumCoverMedia } from "@/components/album-cover-media"
import { ALBUM_DEFAULT_COVER_IMAGE } from "@/lib/api/albums"
import { fetchMyEvents, eventStatusLabel, type Event } from "@/lib/api/events"
import { EventShareButton } from "@/components/event-share-button"
import { toast } from "@/lib/utils/toast"
import { CARD_GRID_CLASS, CARD_COVER_SIZES } from "@/lib/page-layout"
import { eventPriceLabel } from "@/lib/event-pricing"

interface OwnedEventsPanelProps {
  onCreateClick: () => void
}

export function OwnedEventsPanel({ onCreateClick }: OwnedEventsPanelProps) {
  const [ownedEvents, setOwnedEvents] = useState<Event[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setLoadError(null)
    try {
      setOwnedEvents(await fetchMyEvents())
    } catch (e) {
      setOwnedEvents([])
      const msg = e instanceof Error ? e.message : "Erro ao carregar eventos"
      setLoadError(msg)
      toast.error("Não foi possível carregar seus eventos", { description: msg })
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (loadError) {
    return (
      <Card>
        <CardContent className="py-12 text-center text-muted-foreground">
          <p className="text-destructive">{loadError}</p>
          <Button variant="outline" size="sm" className="mt-4" onClick={() => void load()}>
            Tentar novamente
          </Button>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap justify-end gap-2">
        <Button size="sm" onClick={onCreateClick}>
          <Plus className="mr-2 h-4 w-4" />
          Novo evento
        </Button>
        <Button variant="outline" size="sm" asChild>
          <Link href="/meus-albuns">Meus álbuns</Link>
        </Button>
      </div>

      {ownedEvents.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center py-12 text-center text-muted-foreground">
            <Calendar className="mb-3 h-12 w-12 opacity-50" />
            <p className="font-medium text-foreground">Nenhum evento criado ainda</p>
            <p className="mt-2 max-w-sm text-sm">
              Evento agrupa vários álbuns e pastas. Ex.: São João 2026 → São Gonçalo → dia 1.
            </p>
            <Button className="mt-6" size="sm" onClick={onCreateClick}>
              <Plus className="mr-2 h-4 w-4" />
              Criar primeiro evento
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className={CARD_GRID_CLASS}>
          {ownedEvents.map((event) => {
            const priceLabel = eventPriceLabel(event)
            return (
            <Card key={event.id} className="group flex h-full flex-col overflow-hidden rounded-xl border border-border/80 p-0 shadow-sm">
              <div className="relative aspect-square w-full overflow-hidden bg-secondary">
                <AlbumCoverMedia
                  src={event.coverImage || ALBUM_DEFAULT_COVER_IMAGE}
                  alt={event.name}
                  imageClassName="object-contain"
                  sizes={CARD_COVER_SIZES}
                />
              </div>
              <CardContent className="flex flex-1 flex-col space-y-3 p-4">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="line-clamp-2 font-semibold">{event.name}</h2>
                  <Badge variant={event.status === "PUBLISHED" ? "default" : "secondary"}>
                    {eventStatusLabel(event.status)}
                  </Badge>
                </div>
                <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5" />
                    {event.startDate.toLocaleDateString("pt-BR")}
                  </span>
                  {event.location ? (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5" />
                      {event.location}
                    </span>
                  ) : null}
                </div>
                {priceLabel ? (
                  <p className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                    <Tag className="h-3.5 w-3.5" />
                    {priceLabel}
                  </p>
                ) : null}
                <p className="text-xs text-muted-foreground">
                  {event.albumCount} álbum{event.albumCount !== 1 ? "s" : ""}
                </p>
                <Button className="mt-auto w-full" size="sm" asChild>
                  <Link href={`/meus-eventos/${event.id}`}>Gerenciar</Link>
                </Button>
                <EventShareButton
                  eventId={event.id}
                  eventName={event.name}
                  variant="outline"
                  className="w-full"
                />
              </CardContent>
            </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
