"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import Image from "next/image"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Calendar, MapPin, ImageIcon, User } from "lucide-react"
import type { Event } from "@/lib/types"

interface EventCardProps {
  event: Event
}

const categoryLabels: Record<Event["category"], string> = {
  casamento: "Casamento",
  formatura: "Formatura",
  festa: "Festa",
  corporativo: "Corporativo",
  outro: "Outro",
}

export function EventCard({ event }: EventCardProps) {
  const [formattedDate, setFormattedDate] = useState<string>("")

  useEffect(() => {
    const date = new Date(event.date)
    const formatted = new Intl.DateTimeFormat("pt-BR", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }).format(date)
    setFormattedDate(formatted)
  }, [event.date])

  return (
    <Link href={`/evento/${event.id}`}>
      <Card className="group overflow-hidden border-border bg-card transition-all hover:border-accent/50 hover:shadow-lg">
        <div className="relative aspect-[16/10] overflow-hidden">
          <Image
            src={event.coverImage || "/placeholder.svg"}
            alt={event.name}
            fill
            className="object-cover transition-transform duration-300 group-hover:scale-105"
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
          />
          <Badge className="absolute left-3 top-3 bg-background/90 text-foreground border border-border shadow-sm">
            {categoryLabels[event.category]}
          </Badge>
        </div>
        <CardContent className="p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="line-clamp-1 text-base font-semibold text-foreground">{event.name}</h3>
              <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                <User className="h-3.5 w-3.5 shrink-0" />
                <span className="line-clamp-1">{event.photographerName}</span>
              </div>
            </div>
            <Badge className="shrink-0 bg-accent/15 text-accent border border-accent/30">
              R$ {event.pricePerPhoto.toFixed(2)}/foto
            </Badge>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1 rounded-md border border-border bg-secondary/40 px-2 py-1">
              <Calendar className="h-3.5 w-3.5" />
              {formattedDate}
            </span>
            <span className="inline-flex items-center gap-1 rounded-md border border-border bg-secondary/40 px-2 py-1 max-w-full">
              <MapPin className="h-3.5 w-3.5 shrink-0" />
              <span className="line-clamp-1">{event.location}</span>
            </span>
            <span className="inline-flex items-center gap-1 rounded-md border border-border bg-secondary/40 px-2 py-1">
              <ImageIcon className="h-3.5 w-3.5" />
              {event.totalPhotos} fotos
            </span>
          </div>
        </CardContent>
      </Card>
    </Link>
  )
}
