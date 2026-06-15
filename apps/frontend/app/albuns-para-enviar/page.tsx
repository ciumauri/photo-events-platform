"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { Loader2, Upload } from "lucide-react"
import { ProtectedRoute } from "@/components/protected-route"
import { PageHero } from "@/components/page-hero"
import { PageShell } from "@/components/page-shell"
import { PAGE_MAIN_CLASS } from "@/lib/page-layout"
import { Card, CardContent } from "@/components/ui/card"
import { AlbumCoverMedia } from "@/components/album-cover-media"
import { ALBUM_DEFAULT_COVER_IMAGE } from "@/lib/api/albums"
import { fetchCollaboratingAlbums } from "@/lib/api/album-members"
import type { Album } from "@/lib/types"

export default function AlbunsParaEnviarPage() {
  const [albums, setAlbums] = useState<Album[]>([])
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const data = await fetchCollaboratingAlbums()
      setAlbums(data.filter((a) => !a.parentAlbumId))
    } catch {
      setAlbums([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  return (
    <ProtectedRoute allowedRoles={["PHOTOGRAPHER", "ADMIN"]}>
      <PageShell>
        <PageHero
          title="Álbuns para enviar"
          description="Eventos em que você foi aprovado ou convidado — envie fotos nas pastas do álbum."
        />

        <main className={PAGE_MAIN_CLASS}>
        {loading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : albums.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center text-muted-foreground">
              <Upload className="mx-auto mb-3 h-10 w-10 opacity-50" />
              <p>Nenhum álbum disponível para envio.</p>
              <p className="mt-1 text-sm">
                Inscreva-se em eventos disponíveis ou peça um convite por e-mail ao organizador.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {albums.map((album) => (
              <Link key={album.id} href={`/album/${album.id}`} className="group block">
                <Card className="overflow-hidden transition-shadow group-hover:shadow-md">
                  <div className="relative aspect-4/3 overflow-hidden bg-secondary">
                    <AlbumCoverMedia
                      src={album.coverImage || ALBUM_DEFAULT_COVER_IMAGE}
                      alt={album.name}
                      imageClassName="object-cover"
                      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                    />
                  </div>
                  <CardContent className="p-4">
                    <h2 className="font-semibold line-clamp-2">{album.name}</h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {album.date.toLocaleDateString("pt-BR")}
                      {album.location ? ` · ${album.location}` : ""}
                    </p>
                    {(album.subalbumCount ?? 0) > 0 && (
                      <p className="mt-2 text-xs text-muted-foreground">
                        Abra o álbum e escolha a pasta (data/sessão) ou envie na pasta raiz.
                      </p>
                    )}
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        )}
        </main>
      </PageShell>
    </ProtectedRoute>
  )
}
