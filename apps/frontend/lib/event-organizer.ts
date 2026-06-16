import type { Event } from "@/lib/api/events"

export function isEventOrganizer(
  userId: string | undefined | null,
  event: Pick<Event, "organizerId">,
): boolean {
  return Boolean(userId && userId === event.organizerId)
}
