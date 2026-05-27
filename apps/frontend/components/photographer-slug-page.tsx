"use client"

import { useState, useEffect, type ReactNode } from "react"
import Link from "next/link"
import { PageHero } from "@/components/page-hero"
import { PageShell } from "@/components/page-shell"
import { PAGE_MAIN_CLASS } from "@/lib/page-layout"
import { AlbumCard } from "@/components/album-card"
import { Button } from "@/components/ui/button"
import { Camera, ArrowLeft, Loader2 } from "lucide-react"
import { getPhotographerBySlug, getPhotographerAlbumsBySlug } from "@/lib/api"
import type { Album } from "@/lib/types"
import { fetchAlbumCategoryOptions } from "@/lib/album-categories"

interface PhotographerSlugPageProps {
  slug: string
}

function PhotographerCentered({ children }: { children: ReactNode }) {
  return (
    <PageShell>
      <div className="flex flex-1 flex-col items-center justify-center gap-4 px-4 py-16">
        {children}
      </div>
    </PageShell>
  )
}

/** Conteúdo da página do fotógrafo por nick (slug). Usado em /[slug] e /fotografo. */
export function PhotographerSlugPage({ slug }: PhotographerSlugPageProps) {
  const [displayName, setDisplayName] = useState<string>(slug)
  const [albums, setAlbums] = useState<Album[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    void fetchAlbumCategoryOptions().catch(() => {})
  }, [])

  useEffect(() => {
    if (!slug) return
    async function load() {
      try {
        setIsLoading(true)
        setError(null)
        setNotFound(false)
        const photographer = await getPhotographerBySlug(slug)
        if (!photographer) {
          setNotFound(true)
          return
        }
        setDisplayName(photographer.slug || slug)
        const albumList = await getPhotographerAlbumsBySlug(slug, photographer.slug)
        setAlbums(albumList)
      } catch (err) {
        console.error("Error loading photographer page:", err)
        setError("Erro ao carregar a página do fotógrafo. Tente novamente mais tarde.")
      } finally {
        setIsLoading(false)
      }
    }
    load()
  }, [slug])

  if (!slug) {
    return (
      <PhotographerCentered>
        <p className="text-muted-foreground">Página não encontrada.</p>
      </PhotographerCentered>
    )
  }

  if (isLoading) {
    return (
      <PhotographerCentered>
        <Loader2 className="h-8 w-8 animate-spin text-brand" />
      </PhotographerCentered>
    )
  }

  if (notFound) {
    return (
      <PhotographerCentered>
        <Camera className="h-12 w-12 text-muted-foreground" />
        <h1 className="text-xl font-semibold">Fotógrafo não encontrado</h1>
        <p className="max-w-sm text-center text-muted-foreground">
          O perfil que você procura não existe ou não está disponível.
        </p>
        <Button asChild variant="outline">
          <Link href="/">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Voltar ao início
          </Link>
        </Button>
      </PhotographerCentered>
    )
  }

  if (error) {
    return (
      <PhotographerCentered>
        <p className="text-destructive">{error}</p>
        <Button asChild variant="outline">
          <Link href="/">Voltar ao início</Link>
        </Button>
      </PhotographerCentered>
    )
  }

  const title = displayName || slug || "Fotógrafo"

  return (
    <PageShell>
      <PageHero
        size="standard"
        title={title}
        description="Álbuns deste fotógrafo"
        top={
          <Button asChild variant="ghost" size="sm" className="text-white/90 hover:bg-white/10 hover:text-white">
            <Link href="/">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Voltar aos álbuns
            </Link>
          </Button>
        }
      />

      <main className={PAGE_MAIN_CLASS}>
        {albums.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <Camera className="mb-4 h-12 w-12 text-muted-foreground" />
            <h2 className="text-lg font-semibold">Nenhum álbum publicado</h2>
            <p className="mt-1 max-w-sm text-muted-foreground">
              Este fotógrafo ainda não tem álbuns públicos.
            </p>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 sm:gap-3 lg:grid-cols-3 lg:gap-4 xl:grid-cols-4">
            {albums.map((album) => (
              <AlbumCard key={album.id} album={album} />
            ))}
          </div>
        )}
      </main>
    </PageShell>
  )
}
