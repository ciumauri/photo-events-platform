"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { CalendarDays, Loader2, MapPin, Search, SlidersHorizontal, UserPlus, X } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select"
import { EventCard } from "@/components/event-card"
import { enrollInEvent, fetchMyEventEnrollments, type EnrollmentStatus } from "@/lib/api/event-enrollments"
import {
  fetchAvailableEventsPage,
  fetchAvailableEventFacets,
  fetchEventAlbums,
  type Event,
} from "@/lib/api/events"
import { EventEnrollmentDetailSheet } from "@/components/event-enrollment-detail-sheet"
import { ListPagination } from "@/components/list-pagination"
import { getCategoryLabel, fetchAlbumCategoryOptions } from "@/lib/album-categories"
import {
  ALL_CATEGORIES_VALUE,
  ALL_CITIES_VALUE,
  ALL_DATES_VALUE,
  formatEventDateMonthLabel,
  formatEventResultsHeading,
  hasActiveEventFilters,
} from "@/lib/event-list-filters"
import {
  DEFAULT_LIST_PAGE_SIZE,
  pageToSkip,
  type ListPageSize,
} from "@/lib/pagination"
import { toast } from "@/lib/utils/toast"
import { useAuth } from "@/lib/contexts/auth-context"
import { isEventOrganizer } from "@/lib/event-organizer"
import { useRefreshOnVisible } from "@/lib/hooks/use-refresh-on-visible"
import { CARD_GRID_CLASS } from "@/lib/page-layout"

export function AvailableEventsPanel() {
  const router = useRouter()
  const { user } = useAuth()
  const [events, setEvents] = useState<Event[]>([])
  const [totalEvents, setTotalEvents] = useState(0)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState<ListPageSize>(DEFAULT_LIST_PAGE_SIZE)
  const [debouncedSearch, setDebouncedSearch] = useState("")
  const [locationOptions, setLocationOptions] = useState<string[]>([])
  const [dateMonthOptions, setDateMonthOptions] = useState<string[]>([])
  const [categoryOptions, setCategoryOptions] = useState<{ value: string; label: string }[]>([])
  const [enrollmentStatusByEventId, setEnrollmentStatusByEventId] = useState<
    Map<string, EnrollmentStatus>
  >(new Map())
  const [loading, setLoading] = useState(true)
  const [submittingId, setSubmittingId] = useState<string | null>(null)
  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null)
  const [detailOpen, setDetailOpen] = useState(false)

  const [searchQuery, setSearchQuery] = useState("")
  const [selectedCategory, setSelectedCategory] = useState(ALL_CATEGORIES_VALUE)
  const [selectedLocation, setSelectedLocation] = useState(ALL_CITIES_VALUE)
  const [selectedDateMonth, setSelectedDateMonth] = useState(ALL_DATES_VALUE)

  const loadEnrollments = useCallback(async () => {
    if (!user) {
      setEnrollmentStatusByEventId(new Map())
      return
    }
    try {
      const mine = await fetchMyEventEnrollments()
      const byEventId = new Map<string, EnrollmentStatus>()
      for (const enrollment of mine) {
        if (enrollment.status === "PENDING" || enrollment.status === "APPROVED") {
          byEventId.set(enrollment.eventId, enrollment.status)
        }
      }
      setEnrollmentStatusByEventId(byEventId)
    } catch {
      setEnrollmentStatusByEventId(new Map())
    }
  }, [user])

  useEffect(() => {
    void fetchAvailableEventFacets()
      .then((facets) => {
        setLocationOptions(facets.locations)
        setDateMonthOptions(facets.dateMonths)
        setCategoryOptions(
          facets.categorySlugs.map((value) => ({ value, label: getCategoryLabel(value) || value })),
        )
      })
      .catch(() => {})
    void fetchAlbumCategoryOptions().catch(() => {})
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery)
      setPage(1)
    }, 350)
    return () => clearTimeout(timer)
  }, [searchQuery])

  const loadEvents = useCallback(async () => {
    setLoading(true)
    try {
      const result = await fetchAvailableEventsPage({
        skip: pageToSkip(page, pageSize),
        limit: pageSize,
        search: debouncedSearch.trim() || undefined,
        category:
          selectedCategory !== ALL_CATEGORIES_VALUE ? selectedCategory : undefined,
        location: selectedLocation !== ALL_CITIES_VALUE ? selectedLocation : undefined,
        dateMonth: selectedDateMonth !== ALL_DATES_VALUE ? selectedDateMonth : undefined,
      })
      setEvents(result.items)
      setTotalEvents(result.total)
    } catch {
      setEvents([])
      setTotalEvents(0)
    } finally {
      setLoading(false)
    }
  }, [
    page,
    pageSize,
    debouncedSearch,
    selectedCategory,
    selectedLocation,
    selectedDateMonth,
  ])

  useEffect(() => {
    void loadEvents()
  }, [loadEvents])

  useEffect(() => {
    void loadEnrollments()
  }, [loadEnrollments])

  useRefreshOnVisible(loadEnrollments, Boolean(user))

  const filterState = useMemo(
    () => ({
      searchQuery,
      selectedCategory,
      selectedLocation,
      selectedDateMonth,
    }),
    [searchQuery, selectedCategory, selectedLocation, selectedDateMonth],
  )

  const showResultsSummary = hasActiveEventFilters(filterState)

  const resultsHeading = formatEventResultsHeading(totalEvents, {
    searchQuery: searchQuery.trim() ? searchQuery : undefined,
    categoryLabel:
      selectedCategory !== ALL_CATEGORIES_VALUE ? getCategoryLabel(selectedCategory) : undefined,
    locationLabel:
      selectedLocation !== ALL_CITIES_VALUE ? selectedLocation : undefined,
    dateLabel:
      selectedDateMonth !== ALL_DATES_VALUE
        ? formatEventDateMonthLabel(selectedDateMonth)
        : undefined,
  })

  const clearAllFilters = () => {
    setSearchQuery("")
    setSelectedCategory(ALL_CATEGORIES_VALUE)
    setSelectedLocation(ALL_CITIES_VALUE)
    setSelectedDateMonth(ALL_DATES_VALUE)
    setPage(1)
  }

  const handleEnroll = async (eventId: string) => {
    setSubmittingId(eventId)
    try {
      await enrollInEvent(eventId)
      toast.success("Inscrição enviada", {
        description: "Aguarde a aprovação do organizador do evento.",
      })
      await loadEnrollments()
      setDetailOpen(false)
    } catch (e) {
      toast.error("Não foi possível inscrever-se", {
        description: e instanceof Error ? e.message : "Tente novamente.",
      })
    } finally {
      setSubmittingId(null)
    }
  }

  const openDetail = async (event: Event) => {
    const status = enrollmentStatusByEventId.get(event.id)
    if (status === "APPROVED") {
      try {
        const all = await fetchEventAlbums(event.id, true)
        const roots = all.filter((a) => !a.parentAlbumId)
        const folders = all.filter((a) => a.parentAlbumId)
        if (folders.length === 1 && roots.length <= 1) {
          router.push(`/album/${folders[0].id}`)
          return
        }
        if (roots.length === 1 && folders.length === 0) {
          router.push(`/album/${roots[0].id}`)
          return
        }
      } catch {
        /* abre painel com lista de álbuns/pastas */
      }
    }
    setSelectedEvent(event)
    setDetailOpen(true)
  }

  return (
    <>
      <div className="mb-6 space-y-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={selectedDateMonth}
              onValueChange={(v) => {
                setPage(1)
                setSelectedDateMonth(v as string)
              }}
            >
              <SelectTrigger className="h-10 w-full min-w-40 sm:w-auto">
                <CalendarDays className="mr-2 h-4 w-4 shrink-0 text-muted-foreground" />
                <span className="truncate text-left">
                  {selectedDateMonth === ALL_DATES_VALUE
                    ? "Todo o período"
                    : formatEventDateMonthLabel(selectedDateMonth)}
                </span>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL_DATES_VALUE}>Todo o período</SelectItem>
                {dateMonthOptions.map((monthKey) => (
                  <SelectItem key={monthKey} value={monthKey}>
                    {formatEventDateMonthLabel(monthKey)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={selectedLocation}
              onValueChange={(v) => {
                setPage(1)
                setSelectedLocation(v as string)
              }}
            >
              <SelectTrigger className="h-10 w-full min-w-36 sm:w-auto">
                <MapPin className="mr-2 h-4 w-4 shrink-0 text-muted-foreground" />
                <span className="truncate text-left">
                  {selectedLocation === ALL_CITIES_VALUE ? "Local" : selectedLocation}
                </span>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL_CITIES_VALUE}>Todos os locais</SelectItem>
                {locationOptions.map((location) => (
                  <SelectItem key={location} value={location}>
                    {location}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={selectedCategory}
              onValueChange={(v) => {
                setPage(1)
                setSelectedCategory(v as string)
              }}
            >
              <SelectTrigger className="h-10 w-full min-w-36 sm:w-auto">
                <SlidersHorizontal className="mr-2 h-4 w-4 shrink-0 text-muted-foreground" />
                <span className="truncate text-left">
                  {selectedCategory === ALL_CATEGORIES_VALUE
                    ? "Categoria"
                    : getCategoryLabel(selectedCategory)}
                </span>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL_CATEGORIES_VALUE}>Todas as categorias</SelectItem>
                {categoryOptions.map((cat) => (
                  <SelectItem key={cat.value} value={cat.value}>
                    {getCategoryLabel(cat.value)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {showResultsSummary ? (
              <Button
                variant="ghost"
                size="sm"
                className="h-10 text-muted-foreground hover:text-foreground"
                onClick={clearAllFilters}
              >
                <X className="mr-1.5 h-4 w-4" />
                Limpar
              </Button>
            ) : null}
          </div>

          <div className="relative w-full lg:max-w-sm">
            <Search
              className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              placeholder="Buscar por nome, local ou organizador..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-10 pl-9"
            />
          </div>
        </div>

        {showResultsSummary ? (
          <p className="text-sm font-medium text-muted-foreground">{resultsHeading}</p>
        ) : (
          <p className="text-sm text-muted-foreground">
            {totalEvents > 0
              ? `${totalEvents.toLocaleString("pt-BR")} evento${totalEvents === 1 ? "" : "s"} aberto${totalEvents === 1 ? "" : "s"} para inscrição`
              : null}
          </p>
        )}
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      ) : totalEvents === 0 && !showResultsSummary ? (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            <UserPlus className="mx-auto mb-3 h-10 w-10 opacity-50" />
            <p>Nenhum evento aberto para inscrição no momento.</p>
          </CardContent>
        </Card>
      ) : events.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center py-12 text-center">
            <Search className="mb-3 h-10 w-10 text-muted-foreground opacity-50" />
            <p className="font-medium text-foreground">Nenhum evento encontrado</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Tente ajustar os filtros ou o termo de busca.
            </p>
            <Button variant="outline" size="sm" className="mt-4" onClick={clearAllFilters}>
              Limpar filtros
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className={CARD_GRID_CLASS}>
            {events.map((event) => (
              <EventCard
                key={event.id}
                event={event}
                enrollmentStatus={enrollmentStatusByEventId.get(event.id) ?? null}
                isOrganizer={isEventOrganizer(user?.id, event)}
                enrolling={submittingId === event.id}
                onOpenDetail={() => openDetail(event)}
              />
            ))}
          </div>
          <ListPagination
            page={page}
            pageSize={pageSize}
            total={totalEvents}
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setPageSize(size)
              setPage(1)
            }}
            isLoading={loading}
            itemLabel="eventos"
          />
        </>
      )}

      <EventEnrollmentDetailSheet
        event={selectedEvent}
        open={detailOpen}
        onOpenChange={setDetailOpen}
        enrollmentStatus={
          selectedEvent ? enrollmentStatusByEventId.get(selectedEvent.id) ?? null : null
        }
        enrolling={selectedEvent != null && submittingId === selectedEvent.id}
        onEnroll={() => selectedEvent && !isEventOrganizer(user?.id, selectedEvent) && handleEnroll(selectedEvent.id)}
      />
    </>
  )
}
