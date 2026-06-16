"use client"

import Link from "next/link"
import { Button } from "@/components/ui/button"
import {
  EVENT_HUB_TABS,
  eventHubHref,
  type EventHubTab,
} from "@/lib/event-hub"
import { cn } from "@/lib/utils"

interface EventHubNavProps {
  activeTab: EventHubTab
  className?: string
}

export function EventHubNav({ activeTab, className }: EventHubNavProps) {
  return (
    <nav
      className={cn("mb-6 flex flex-wrap gap-2", className)}
      aria-label="Navegação de eventos"
    >
      {EVENT_HUB_TABS.map((tab) => {
        const isActive = tab.id === activeTab
        return (
          <Button
            key={tab.id}
            variant={isActive ? "default" : "outline"}
            size="sm"
            className={cn(
              "rounded-full",
              isActive
                ? "bg-brand text-brand-foreground hover:bg-brand-hover"
                : "border-border hover:border-brand/30 hover:text-brand",
            )}
            asChild
          >
            <Link href={eventHubHref(tab.id)}>{tab.label}</Link>
          </Button>
        )
      })}
    </nav>
  )
}
