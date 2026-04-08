"use client"

import { useState, useEffect } from "react"
import { useParams, useRouter } from "next/navigation"
import Link from "next/link"
import { Header } from "@/components/header"
import { AlbumCard } from "@/components/album-card"
import { Button } from "@/components/ui/button"
import { Camera, ArrowLeft, Loader2 } from "lucide-react"
import { getPhotographer, getPhotographerAlbums } from "@/lib/api"
import type { Album } from "@/lib/types"
import { fetchAlbumCategoryOptions } from "@/lib/album-categories"

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export default function FotografoPage() {
  const params = useParams()
  const router = useRouter()
  const id = typeof params?.id === "string" ? params.id : ""
  const [photographerName, setPhotographerName] = useState<string>("")
  const [albums, setAlbums] = useState<Album[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    void fetchAlbumCategoryOptions().catch(() => {})
  }, [])

  useEffect(() => {
    if (!id) return
    // Se não for um UUID completo, redireciona para /[slug] (ex: /fotografo/45ac8649 -> /45ac8649)
    if (!UUID_REGEX.test(id)) {
      router.replace(`/${id}`)
      return
    }
    async function load() {
      try {
        setIsLoading(true)
        setError(null)
        setNotFound(false)
        const photographer = await getPhotographer(id)
        if (!photographer) {
          setNotFound(true)
          return
        }
        // Redireciona para a URL canônica por slug: /fotografo-45ac8649
        if (photographer.slug) {
          router.replace(`/${photographer.slug}`)
          return
        }
        setPhotographerName(photographer.email)
        const albumList = await getPhotographerAlbums(id, photographer.email)
        setAlbums(albumList)
      } catch (err) {
        console.error("Error loading photographer page:", err)
        setError("Erro ao carregar a página do fotógrafo. Tente novamente mais tarde.")
      } finally {
        setIsLoading(false)
      }
    }
    load()
  }, [id, router])

  if (!id) {
    return (
      <div className="flex flex-col min-h-screen bg-background">
        <Header />
        <div className="flex-1 flex items-center justify-center px-4">
          <p className="text-muted-foreground">ID do fotógrafo não informado.</p>
        </div>
      </div>
    )
  }

  if (isLoading) {
    return (
      <div className="flex flex-col min-h-screen bg-background">
        <Header />
        <div className="flex-1 flex items-center justify-center px-4">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      </div>
    )
  }

  if (notFound) {
    return (
      <div className="flex flex-col min-h-screen bg-background">
        <Header />
        <div className="flex-1 flex flex-col items-center justify-center px-4 gap-4">
          <Camera className="h-12 w-12 text-muted-foreground" />
          <h1 className="text-xl font-semibold">Fotógrafo não encontrado</h1>
          <p className="text-muted-foreground text-center max-w-sm">
            O perfil que você procura não existe ou não está disponível.
          </p>
          <Button asChild variant="outline">
            <Link href="/albuns">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Voltar ao início
            </Link>
          </Button>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex flex-col min-h-screen bg-background">
        <Header />
        <div className="flex-1 flex flex-col items-center justify-center px-4 gap-4">
          <p className="text-destructive">{error}</p>
          <Button asChild variant="outline">
            <Link href="/albuns">Voltar ao início</Link>
          </Button>
        </div>
      </div>
    )
  }

  const displayName = photographerName || "Fotógrafo"

  return (
    <div className="flex flex-col min-h-screen bg-background">
      <Header />

      {/* Cabeçalho da página do fotógrafo */}
      <section className="border-b border-border bg-card/50">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <Button asChild variant="ghost" size="sm" className="mb-4 -ml-1">
            <Link href="/albuns">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Voltar aos álbuns
            </Link>
          </Button>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                {displayName}
              </h1>
              <p className="mt-1 text-muted-foreground">
                Álbuns deste fotógrafo
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Lista de álbuns */}
      <section className="flex-1 mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {albums.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <Camera className="h-12 w-12 text-muted-foreground mb-4" />
            <h2 className="text-lg font-semibold">Nenhum álbum publicado</h2>
            <p className="text-muted-foreground mt-1 max-w-sm">
              Este fotógrafo ainda não tem álbuns públicos.
            </p>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 sm:gap-3 lg:grid-cols-3 lg:gap-4">
            {albums.map((album) => (
              <AlbumCard key={album.id} album={album} />
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
