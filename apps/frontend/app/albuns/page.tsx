"use client"

import { useState, useEffect, useRef } from "react"
import { useSearchParams } from "next/navigation"
import { Header } from "@/components/header"
import { AlbumCard } from "@/components/album-card"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Search, SlidersHorizontal, Loader2 } from "lucide-react"
import { fetchAlbums } from "@/lib/api"
import type { Album } from "@/lib/types"
import {
  MAIN_HOME_CATEGORIES,
  fetchAlbumCategoryOptions,
  type AlbumCategoryOption,
} from "@/lib/album-categories"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Checkbox } from "@/components/ui/checkbox"

export default function AlbunsPage() {
  const [searchQuery, setSearchQuery] = useState("")
  const [selectedCategories, setSelectedCategories] = useState<string[]>([])
  const [albums, setAlbums] = useState<Album[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const searchParams = useSearchParams()
  const searchInputRef = useRef<HTMLInputElement>(null)
  const [filterDialogOpen, setFilterDialogOpen] = useState(false)
  const [categorySearch, setCategorySearch] = useState("")
  const [categoryOptions, setCategoryOptions] = useState<AlbumCategoryOption[]>([])

  useEffect(() => {
    void fetchAlbumCategoryOptions()
      .then(setCategoryOptions)
      .catch((err) => console.error("Error loading album categories:", err))
  }, [])

  useEffect(() => {
    async function loadAlbums() {
      try {
        setIsLoading(true)
        setError(null)
        const data = await fetchAlbums()
        setAlbums(data)
      } catch (err) {
        console.error("Error loading albums:", err)
        setError("Erro ao carregar \u00e1lbuns. Tente novamente mais tarde.")
      } finally {
        setIsLoading(false)
      }
    }

    loadAlbums()
  }, [])

  useEffect(() => {
    const shouldFocus = searchParams?.get("focus") === "search"
    if (shouldFocus) {
      setTimeout(() => {
        searchInputRef.current?.focus()
      }, 50)
    }
  }, [searchParams])

  const hasCategoryFilter = selectedCategories.length > 0

  const filteredCategoryOptions = categoryOptions.filter((c) =>
    c.label.toLowerCase().includes(categorySearch.toLowerCase()),
  )

  const filteredAlbums = albums.filter((album) => {
    const matchesSearch =
      album.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      album.location.toLowerCase().includes(searchQuery.toLowerCase())
    const matchesCategory =
      !hasCategoryFilter ||
      selectedCategories.some(
        (sel) => sel === album.category || sel === album.categoryGroup,
      )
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

  return (
    <div className="flex flex-col min-h-screen bg-background">
      <Header />

      {/* Hero Section */}
      <section className="border-b border-border bg-card/50">
        <div className="mx-auto w-full max-w-[min(100%,100rem)] px-4 py-12 sm:px-6 sm:py-16 lg:px-8 xl:px-10">
          <div className="mx-auto max-w-2xl text-center">
            <h1 className="text-balance text-3xl font-bold tracking-tight sm:text-4xl lg:text-5xl">
              {"Encontre suas fotos de \u00e1lbuns"}
            </h1>
            <p className="mt-4 text-pretty text-lg text-muted-foreground">
              {
                "Busque pelo \u00e1lbum, encontre suas melhores fotos e fa\u00e7a download instant\u00e2neo ap\u00f3s o pagamento."
              }
            </p>
          </div>

          {/* Search */}
          <div className="mx-auto mt-8 max-w-xl">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  ref={searchInputRef}
                  placeholder={"Buscar \u00e1lbuns por nome ou local..."}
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
                    {"Selecione uma ou mais categorias para filtrar os \u00e1lbuns."}
                  </p>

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

            <div className="mt-4 flex flex-col gap-3">
              <div className="flex flex-wrap justify-center gap-2">
                {MAIN_HOME_CATEGORIES.map((category) => (
                  <Badge
                    key={category.value}
                    variant={isChipActive(category.value) ? "default" : "outline"}
                    className={`cursor-pointer transition-colors ${
                      isChipActive(category.value)
                        ? "bg-brand text-white hover:bg-brand/90"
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
      <main className="mx-auto w-full max-w-[min(100%,100rem)] px-4 py-4 sm:px-6 lg:px-8 xl:px-10">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold">
            {isLoading ? (
              "Carregando \u00e1lbuns..."
            ) : error ? (
              "Erro ao carregar \u00e1lbuns"
            ) : (
              <>
                {`${filteredAlbums.length} \u00e1lbum${filteredAlbums.length !== 1 ? "s" : ""} encontrado${
                  filteredAlbums.length !== 1 ? "s" : ""
                }`}
              </>
            )}
          </h2>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="h-8 w-8 animate-spin text-brand" />
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <div className="rounded-full bg-destructive/10 p-4">
              <Search className="h-8 w-8 text-destructive" />
            </div>
            <h3 className="mt-4 font-medium">{"Erro ao carregar \u00e1lbuns"}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{error}</p>
            <Button
              variant="outline"
              className="mt-4"
              onClick={() => window.location.reload()}
            >
              Tentar novamente
            </Button>
          </div>
        ) : filteredAlbums.length > 0 ? (
          <div className="grid gap-3 sm:grid-cols-2 sm:gap-3 lg:grid-cols-4 lg:gap-4">
            {filteredAlbums.map((album) => (
              <AlbumCard key={album.id} album={album} />
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <div className="rounded-full bg-secondary p-4">
              <Search className="h-8 w-8 text-muted-foreground" />
            </div>
            <h3 className="mt-4 font-medium">{"Nenhum \u00e1lbum encontrado"}</h3>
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
