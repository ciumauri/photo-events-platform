"use client"

import { Share2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { shareEventLink } from "@/lib/event-share"
import { cn } from "@/lib/utils"

interface EventShareButtonProps {
  eventId: string
  eventName?: string
  variant?: "default" | "outline" | "secondary" | "ghost"
  size?: "md" | "sm" | "lg" | "icon"
  className?: string
  showLabel?: boolean
}

export function EventShareButton({
  eventId,
  eventName,
  variant = "outline",
  size = "sm",
  className,
  showLabel = true,
}: EventShareButtonProps) {
  return (
    <Button
      type="button"
      variant={variant}
      size={size}
      className={cn(className)}
      onClick={() => void shareEventLink(eventId, eventName)}
    >
      <Share2 className={cn("h-4 w-4", showLabel && "mr-2")} />
      {showLabel ? "Compartilhar" : <span className="sr-only">Compartilhar evento</span>}
    </Button>
  )
}
