"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import Image from "next/image"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Calendar, MapPin, ImageIcon } from "lucide-react"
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
        <div className="relative aspect-[4/3] overflow-hidden">
          <Image
            src={event.coverImage || "/placeholder.svg"}
            alt={event.name}
            fill
            className="object-cover transition-transform duration-300 group-hover:scale-105"
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-background/80 via-transparent to-transparent" />
          <Badge className="absolute left-3 top-3 bg-accent text-accent-foreground">
            {categoryLabels[event.category]}
          </Badge>
        </div>
        <CardContent className="p-4">
          <h3 className="mb-2 line-clamp-1 text-lg font-semibold text-foreground">{event.name}</h3>
          <div className="mb-3 space-y-1.5">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Calendar className="h-4 w-4" />
              <span>{formattedDate}</span>
            </div>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <MapPin className="h-4 w-4" />
              <span className="line-clamp-1">{event.location}</span>
            </div>
          </div>
          <div className="flex items-center justify-between border-t border-border pt-3">
            <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <ImageIcon className="h-4 w-4" />
              <span>{event.totalPhotos} fotos</span>
            </div>
            <div className="text-sm font-medium text-accent">
              R$ {event.pricePerPhoto.toFixed(2)}/foto
            </div>
          </div>
        </CardContent>
      </Card>
    </Link>
  )
}
