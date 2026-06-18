"use client"

import Link from "next/link"
import { Button } from "@/components/ui/button"
import { ExternalLink, Pencil, Share2, Trash2 } from "lucide-react"
import { toast } from "@/lib/utils/toast"
import { getSiteUrl } from "@/lib/site-url"

interface PhotographerAlbumCardFooterProps {
  albumId: string
  albumName: string
  onEdit: () => void
  onDelete: () => void
}

/**
 * Rodapé do card do fotógrafo: uma única linha (uma `div`) com
 * Detalhes (~flex) + editar, partilhar e excluir.
 * Envio de fotos fica apenas dentro da página do álbum.
 */
export function PhotographerAlbumCardFooter({
  albumId,
  albumName,
  onEdit,
  onDelete,
}: PhotographerAlbumCardFooterProps) {
  const shareUrl = `${getSiteUrl()}/album/${albumId}`

  const handleShare = async () => {
    const title = albumName
    const text = `Álbum: ${albumName}`
    try {
      if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
        await navigator.share({ title, text, url: shareUrl })
        return
      }
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") return
    }
    try {
      await navigator.clipboard.writeText(shareUrl)
      toast.success("Link copiado", {
        description: "Cole onde quiser partilhar o álbum.",
      })
    } catch {
      toast.error("Não foi possível copiar o link")
    }
  }

  return (
    <div className="mt-auto flex w-full min-w-0 items-stretch gap-2 border-t border-border pt-3">
      <Button
        asChild
        type="button"
        className="h-11 min-h-11 min-w-0 flex-1 gap-2 rounded-xl bg-brand px-4 font-medium text-brand-foreground shadow-none hover:bg-brand/90 sm:h-12"
      >
        <Link href={`/album/${albumId}`} className="flex items-center justify-center gap-2 whitespace-nowrap">
          <ExternalLink className="h-4 w-4 shrink-0 opacity-95" aria-hidden />
          Detalhes
        </Link>
      </Button>
      <Button
        type="button"
        variant="outline"
        size="icon"
        className="h-11 w-11 shrink-0 rounded-xl border-border bg-muted/40 text-foreground shadow-sm hover:bg-muted sm:h-12 sm:w-12"
        aria-label="Editar álbum"
        onClick={onEdit}
      >
        <Pencil className="h-4 w-4" />
      </Button>
      <Button
        type="button"
        variant="outline"
        size="icon"
        className="h-11 w-11 shrink-0 rounded-xl border-border bg-muted/40 text-foreground shadow-sm hover:bg-muted sm:h-12 sm:w-12"
        aria-label="Compartilhar link do álbum"
        onClick={() => void handleShare()}
      >
        <Share2 className="h-4 w-4" />
      </Button>
      <Button
        type="button"
        variant="outline"
        size="icon"
        className="h-11 w-11 shrink-0 rounded-xl border-border bg-muted/40 text-foreground shadow-sm hover:bg-destructive/10 sm:h-12 sm:w-12"
        aria-label="Excluir álbum"
        onClick={onDelete}
      >
        <Trash2 className="h-4 w-4 text-destructive" aria-hidden />
      </Button>
    </div>
  )
}
