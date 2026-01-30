"use client"

import { useState, useEffect, useRef } from "react"
import { useSearchParams, useRouter } from "next/navigation"
import { Header } from "@/components/header"
import { useAuth } from "@/lib/contexts/auth-context"
import { EventCard } from "@/components/event-card"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Search, SlidersHorizontal, Loader2 } from "lucide-react"
import { fetchEvents } from "@/lib/api"
import type { Event } from "@/lib/types"
import { EVENT_CATEGORIES, MAIN_HOME_CATEGORIES } from "@/lib/event-categories"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Checkbox } from "@/components/ui/checkbox"

export default function HomePage() {
  const router = useRouter()
  const { user, isLoading: authLoading } = useAuth()
  const [searchQuery, setSearchQuery] = useState("")
  const [selectedCategories, setSelectedCategories] = useState<string[]>([])
  const [events, setEvents] = useState<Event[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const searchParams = useSearchParams()
  const searchInputRef = useRef<HTMLInputElement>(null)
  const [filterDialogOpen, setFilterDialogOpen] = useState(false)
  const [categorySearch, setCategorySearch] = useState("")

  // Fotógrafo: home é a página Meus eventos
  useEffect(() => {
    if (authLoading) return
    if (user?.role === "PHOTOGRAPHER") {
      router.replace("/meus-eventos")
    }
  }, [user?.role, authLoading, router])

  useEffect(() => {
    async function loadEvents() {
      try {
        setIsLoading(true)
        setError(null)
        const data = await fetchEvents()
        setEvents(data)
      } catch (err) {
        console.error("Error loading events:", err)
        setError("Erro ao carregar eventos. Tente novamente mais tarde.")
      } finally {
        setIsLoading(false)
      }
    }

    loadEvents()
  }, [])

  useEffect(() => {
    const shouldFocus = searchParams?.get("focus") === "search"
    if (shouldFocus) {
      // Aguardar um tick para garantir render do input
      setTimeout(() => {
        searchInputRef.current?.focus()
      }, 50)
    }
  }, [searchParams])

  const hasCategoryFilter = selectedCategories.length > 0

  const filteredCategoryOptions = EVENT_CATEGORIES.filter((c) =>
    c.label.toLowerCase().includes(categorySearch.toLowerCase()),
  )

  const filteredEvents = events.filter((event) => {
    const matchesSearch =
      event.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      event.location.toLowerCase().includes(searchQuery.toLowerCase())
    const matchesCategory =
      !hasCategoryFilter || selectedCategories.includes(event.category)
    return matchesSearch && matchesCategory
  })

  const handleChipClick = (value: string) => {
    if (value === "all") {
      setSelectedCategories([])
    } else {
      setSelectedCategories([value])
    }
  }

  const toggleCategoryFilter = (value: string) => {
    setSelectedCategories((prev) =>
      prev.includes(value) ? prev.filter((v) => v !== value) : [...prev, value],
    )
  }

  const isChipActive = (value: string) => {
    if (value === "all") return !hasCategoryFilter
    return hasCategoryFilter && selectedCategories.length === 1 && selectedCategories[0] === value
  }

  // Fotógrafo é redirecionado para o dashboard
  if (user?.role === "PHOTOGRAPHER") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-accent border-t-transparent" />
      </div>
    )
  }

  return (
    <div className="flex flex-col min-h-screen bg-background">
      <Header />

      {/* Hero Section */}
      <section className="border-b border-border bg-card/50">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <h1 className="text-balance text-3xl font-bold tracking-tight sm:text-4xl lg:text-5xl">
              Encontre suas fotos de eventos
            </h1>
            <p className="mt-4 text-pretty text-lg text-muted-foreground">
              Busque pelo evento, encontre suas melhores fotos e faca download instantaneo apos o
              pagamento.
            </p>
          </div>

          {/* Search */}
          <div className="mx-auto mt-8 max-w-xl">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  ref={searchInputRef}
                  placeholder="Buscar eventos por nome ou local..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="bg-secondary pl-10"
                />
              </div>
              <Dialog open={filterDialogOpen} onOpenChange={setFilterDialogOpen}>
                <Button
                  variant="outline"
                  size="icon"
                  aria-label="Filtros"
                  onClick={() => setFilterDialogOpen(true)}
                >
                  <SlidersHorizontal className="h-4 w-4" />
                </Button>

                <DialogContent className="max-w-sm w-[calc(100vw-2rem)] border-border bg-card p-4 sm:p-5">
                  <DialogTitle className="text-base sm:text-lg font-semibold">
                    Filtrar por categoria
                  </DialogTitle>
                  <p className="mt-1 text-xs sm:text-sm text-muted-foreground">
                    Selecione uma ou mais categorias para filtrar os eventos.
                  </p>

                  {/* Campo de busca dentro do modal de filtros */}
                  <div className="mt-3">
                    <Input
                      placeholder="Buscar categorias..."
                      value={categorySearch}
                      onChange={(e) => setCategorySearch(e.target.value)}
                      className="h-8 text-xs sm:h-9 sm:text-sm"
                    />
                  </div>

                  <ScrollArea className="mt-3 max-h-64 pr-2">
                    <div className="space-y-1.5">
                      {filteredCategoryOptions.map((c) => {
                        const checked = selectedCategories.includes(c.value)
                        return (
                          <button
                            key={c.value}
                            type="button"
                            className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-sm text-left hover:bg-secondary"
                            onClick={() => toggleCategoryFilter(c.value)}
                          >
                            <span>{c.label}</span>
                            <Checkbox checked={checked} />
                          </button>
                        )
                      })}
                    </div>
                  </ScrollArea>

                  <div className="mt-4 flex justify-between gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="text-xs sm:text-sm"
                      onClick={() => setSelectedCategories([])}
                    >
                      Limpar
                    </Button>
                    <Button
                      size="sm"
                      className="text-xs sm:text-sm"
                      onClick={() => setFilterDialogOpen(false)}
                    >
                      Aplicar
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>
            </div>

            {/* Category filters */}
            <div className="mt-4 flex flex-col gap-3">
              {/* Badges principais */}
              <div className="flex flex-wrap justify-center gap-2">
                {MAIN_HOME_CATEGORIES.map((category) => (
                <Badge
                  key={category.value}
                  variant={isChipActive(category.value) ? "default" : "outline"}
                  className={`cursor-pointer transition-colors ${
                    isChipActive(category.value)
                      ? "bg-accent text-accent-foreground hover:bg-accent/90"
                      : "hover:bg-secondary"
                  }`}
                  onClick={() => handleChipClick(category.value)}
                >
                  {category.label}
                </Badge>
              ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Events Grid */}
      <main className="mx-auto max-w-7xl px-4 py-4 sm:px-6 lg:px-8">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold">
            {isLoading ? (
              "Carregando eventos..."
            ) : error ? (
              "Erro ao carregar eventos"
            ) : (
              <>
                {filteredEvents.length} evento{filteredEvents.length !== 1 ? "s" : ""} encontrado
                {filteredEvents.length !== 1 ? "s" : ""}
              </>
            )}
          </h2>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="h-8 w-8 animate-spin text-accent" />
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <div className="rounded-full bg-destructive/10 p-4">
              <Search className="h-8 w-8 text-destructive" />
            </div>
            <h3 className="mt-4 font-medium">Erro ao carregar eventos</h3>
            <p className="mt-1 text-sm text-muted-foreground">{error}</p>
            <Button
              variant="outline"
              className="mt-4"
              onClick={() => window.location.reload()}
            >
              Tentar novamente
            </Button>
          </div>
        ) : filteredEvents.length > 0 ? (
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {filteredEvents.map((event) => (
              <EventCard key={event.id} event={event} />
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <div className="rounded-full bg-secondary p-4">
              <Search className="h-8 w-8 text-muted-foreground" />
            </div>
            <h3 className="mt-4 font-medium">Nenhum evento encontrado</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Tente ajustar sua busca ou filtros
            </p>
            <Button
              variant="outline"
              className="mt-4 bg-transparent"
              onClick={() => {
                setSearchQuery("")
                setSelectedCategories([])
              }}
            >
              Limpar filtros
            </Button>
          </div>
        )}
      </main>
    </div>
  )
}
