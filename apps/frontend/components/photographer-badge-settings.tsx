"use client"

import { useRef, useState } from "react"
import { ImageIcon, Loader2, Trash2, Upload } from "lucide-react"
import { Button } from "@/components/ui/button"
import { toast } from "@/lib/utils/toast"
import { uploadBadgeImage, deleteBadgeImage } from "@/lib/api/auth"
import { useAuth } from "@/lib/contexts/auth-context"

export function PhotographerBadgeSettings() {
  const { user, refreshUser } = useAuth()
  const inputRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const [removing, setRemoving] = useState(false)

  if (!user || (user.role !== "PHOTOGRAPHER" && user.role !== "ADMIN")) {
    return null
  }

  const previewUrl = user.badge_image_url ?? null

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
      await uploadBadgeImage(file)
      await refreshUser()
      toast.success("Foto do badge atualizada")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Falha ao enviar imagem")
    } finally {
      setUploading(false)
    }
  }

  const onRemove = async () => {
    setRemoving(true)
    try {
      await deleteBadgeImage()
      await refreshUser()
      toast.success("Foto do badge removida")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Falha ao remover")
    } finally {
      setRemoving(false)
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-sm font-semibold mb-2 flex items-center gap-2">
          <ImageIcon className="h-4 w-4 text-brand" aria-hidden />
          Foto do badge
        </h3>
        <p className="text-xs text-muted-foreground mb-3">
          Esta imagem aparece no canto dos seus álbuns na listagem pública, ao lado do seu nome.
          Formatos: JPG, PNG, GIF ou WebP. Ficheiros grandes são redimensionados automaticamente
          (máx. 20 MB para envio).
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <span className="relative flex h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-border bg-muted">
            {previewUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={previewUrl} alt="" className="h-full w-full object-cover" />
            ) : (
              <ImageIcon className="m-auto h-6 w-6 text-muted-foreground" aria-hidden />
            )}
          </span>
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/gif,image/webp"
            className="hidden"
            onChange={onFileChange}
          />
          <Button type="button" variant="outline" disabled={uploading} onClick={onPickFile}>
            {uploading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Enviando...
              </>
            ) : (
              <>
                <Upload className="mr-2 h-4 w-4" />
                Carregar imagem
              </>
            )}
          </Button>
          {previewUrl ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-destructive hover:text-destructive"
              disabled={removing}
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
    </div>
  )
}
