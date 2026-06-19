"use client"

import { useRef, useState } from "react"
import { ImageIcon, Loader2, Trash2, Upload } from "lucide-react"
import { Button } from "@/components/ui/button"
import { toast } from "@/lib/utils/toast"
import { ALBUM_DEFAULT_COVER_IMAGE } from "@/lib/api/albums"
import {
  deleteEventCoverImage,
  uploadEventCoverImage,
  type Event,
} from "@/lib/api/events"
import { AlbumCoverMedia } from "@/components/album-cover-media"

interface EventCoverSettingsProps {
  event: Event
  onUpdated?: (event: Event) => void
  disabled?: boolean
}

export function EventCoverSettings({ event, onUpdated, disabled = false }: EventCoverSettingsProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const [removing, setRemoving] = useState(false)

  const hasCover = Boolean(event.coverImage && event.coverImage !== ALBUM_DEFAULT_COVER_IMAGE)
  const previewSrc = hasCover ? event.coverImage : ALBUM_DEFAULT_COVER_IMAGE

  const onPickFile = () => inputRef.current?.click()

  const onFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ""
    if (!file) return
    if (!file.type.startsWith("image/")) {
      toast.error("Escolha um arquivo de imagem")
      return
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error("Imagem muito grande (máximo 10 MB para envio)")
      return
    }
    setUploading(true)
    try {
      const updated = await uploadEventCoverImage(event.id, file)
      onUpdated?.(updated)
      toast.success("Capa do evento atualizada")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Falha ao enviar capa")
    } finally {
      setUploading(false)
    }
  }

  const onRemove = async () => {
    setRemoving(true)
    try {
      const updated = await deleteEventCoverImage(event.id)
      onUpdated?.(updated)
      toast.success("Capa do evento removida")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Falha ao remover capa")
    } finally {
      setRemoving(false)
    }
  }

  return (
    <div className="space-y-3">
      <div>
        <h3 className="mb-1 flex items-center gap-2 text-sm font-semibold">
          <ImageIcon className="h-4 w-4 text-brand" aria-hidden />
          Capa do evento
        </h3>
        <p className="text-xs text-muted-foreground">
          Banner quadrado (1080×1080) nos cards de eventos. JPG, PNG, GIF ou WebP — redimensionado
          automaticamente.
        </p>
      </div>
      <div className="relative aspect-square w-full max-w-40 overflow-hidden rounded-lg border border-border bg-muted sm:max-w-44">
        <AlbumCoverMedia
          src={previewSrc}
          alt={`Capa de ${event.name}`}
          imageClassName="object-contain"
          sizes="176px"
        />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/gif,image/webp"
          className="hidden"
          onChange={onFileChange}
          disabled={disabled}
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled || uploading}
          onClick={onPickFile}
        >
          {uploading ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Enviando...
            </>
          ) : (
            <>
              <Upload className="mr-2 h-4 w-4" />
              {hasCover ? "Trocar capa" : "Carregar capa"}
            </>
          )}
        </Button>
        {hasCover ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="text-destructive hover:text-destructive"
            disabled={disabled || removing}
            onClick={onRemove}
          >
            {removing ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <>
                <Trash2 className="mr-1 h-4 w-4" />
                Remover
              </>
            )}
          </Button>
        ) : null}
      </div>
    </div>
  )
}
