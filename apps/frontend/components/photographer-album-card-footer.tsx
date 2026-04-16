"use client"

import Link from "next/link"
import { Button } from "@/components/ui/button"
import { ExternalLink, Pencil, Upload, Trash2 } from "lucide-react"

interface PhotographerAlbumCardFooterProps {
  albumId: string
  isFolderRoot: boolean
  onEdit: () => void
  onUpload: () => void
  onDelete: () => void
}

/** Rodapé do card de álbum do fotógrafo: Ver detalhes (laranja) + editar, enviar, excluir. */
export function PhotographerAlbumCardFooter({
  albumId,
  isFolderRoot,
  onEdit,
  onUpload,
  onDelete,
}: PhotographerAlbumCardFooterProps) {
  return (
    <div className="mt-auto flex w-full min-w-0 flex-col gap-2 border-t border-border pt-3">
      <div className="flex flex-wrap items-stretch gap-2">
        <Button
          asChild
          type="button"
          className="h-11 min-h-11 min-w-0 flex-1 gap-2 rounded-xl bg-brand px-4 font-medium text-brand-foreground shadow-none hover:bg-brand/90 sm:h-12 sm:min-w-[58%]"
        >
          <Link href={`/album/${albumId}`} className="flex items-center justify-center gap-2">
            <ExternalLink className="h-4 w-4 shrink-0 opacity-95" aria-hidden />
            Ver detalhes
          </Link>
        </Button>
        <div className="flex min-w-0 flex-1 justify-end gap-2 sm:shrink-0">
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
          {isFolderRoot ? (
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="h-11 w-11 shrink-0 cursor-not-allowed rounded-xl border-border opacity-60 shadow-sm"
              disabled
              title="Envie fotos apenas dentro de uma pasta"
              aria-label="Enviar fotos (indisponível para álbum-pasta)"
            >
              <Upload className="h-4 w-4" />
            </Button>
          ) : (
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="h-11 w-11 shrink-0 rounded-xl border-border bg-muted/40 text-foreground shadow-sm hover:bg-muted sm:h-12 sm:w-12"
              aria-label="Enviar fotos"
              onClick={onUpload}
            >
              <Upload className="h-4 w-4" />
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="h-11 w-11 shrink-0 rounded-xl border-border bg-muted/40 text-destructive shadow-sm hover:bg-destructive/10 sm:h-12 sm:w-12"
            aria-label="Excluir álbum"
            onClick={onDelete}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  )
}
