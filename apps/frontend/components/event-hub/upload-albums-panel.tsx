"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { Loader2, Upload } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { AlbumCoverMedia } from "@/components/album-cover-media"
import { ALBUM_DEFAULT_COVER_IMAGE } from "@/lib/api/albums"
import { fetchCollaboratingAlbums } from "@/lib/api/album-members"
import type { Album } from "@/lib/types"
import { useRefreshOnVisible } from "@/lib/hooks/use-refresh-on-visible"
import { CARD_GRID_CLASS, CARD_COVER_SIZES } from "@/lib/page-layout"

export function UploadAlbumsPanel() {
  const [albums, setAlbums] = useState<Album[]>([])
  const [loading, setLoading] = useState(true)

  const load = useCallback(async (options?: { silent?: boolean }) => {
    if (!options?.silent) {
      setLoading(true)
    }
    try {
      const data = await fetchCollaboratingAlbums()
      setAlbums(data.filter((a) => !a.parentAlbumId))
    } catch {
      if (!options?.silent) {
        setAlbums([])
      }
    } finally {
      if (!options?.silent) {
        setLoading(false)
      }
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  useRefreshOnVisible(useCallback(() => load({ silent: true }), [load]))

  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (albums.length === 0) {
    return (
      <Card>
        <CardContent className="py-12 text-center text-muted-foreground">
          <Upload className="mx-auto mb-3 h-10 w-10 opacity-50" />
          <p>Nenhum álbum disponível para envio.</p>
          <p className="mt-1 text-sm">
            Inscreva-se em eventos disponíveis ou peça um convite por e-mail ao organizador.
          </p>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className={CARD_GRID_CLASS}>
      {albums.map((album) => (
        <Link key={album.id} href={`/album/${album.id}`} className="group block h-full">
          <Card className="flex h-full flex-col overflow-hidden transition-shadow group-hover:shadow-md">
            <div className="relative aspect-square overflow-hidden bg-secondary">
              <AlbumCoverMedia
                src={album.coverImage || ALBUM_DEFAULT_COVER_IMAGE}
                alt={album.name}
                imageClassName="object-cover"
                sizes={CARD_COVER_SIZES}
              />
            </div>
            <CardContent className="p-4">
              <h2 className="line-clamp-2 font-semibold">{album.name}</h2>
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
  )
}
