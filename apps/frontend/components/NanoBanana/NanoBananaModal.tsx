'use client'

import { useState } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Loader2, Sparkles, AlertCircle, CheckCircle } from 'lucide-react'
import { batchProcessAlbum } from '@/lib/api/nano-banana'
import { toast } from '@/lib/utils/toast'
import type { Photo, Album } from '@/lib/types'

interface NanoBananaModalProps {
  isOpen: boolean
  onClose: () => void
  photos: Photo[]
  album: Album | null
  onSuccess?: () => void
}

export function NanoBananaModal({
  isOpen,
  onClose,
  photos,
  album,
  onSuccess,
}: NanoBananaModalProps) {
  const [isProcessing, setIsProcessing] = useState(false)
  const [processedCount, setProcessedCount] = useState(0)
  const [selectedPhotos, setSelectedPhotos] = useState<Set<string>>(new Set(photos.map(p => p.id)))

  const handleTogglePhoto = (photoId: string) => {
    setSelectedPhotos(prev => {
      const newSet = new Set(prev)
      if (newSet.has(photoId)) {
        newSet.delete(photoId)
      } else {
        newSet.add(photoId)
      }
      return newSet
    })
  }

  const handleSelectAll = () => {
    setSelectedPhotos(new Set(photos.map(p => p.id)))
  }

  const handleDeselectAll = () => {
    setSelectedPhotos(new Set())
  }

  const handleProcess = async () => {
    if (!album || selectedPhotos.size === 0) {
      toast.error('Selecione fotos para processar')
      return
    }

    try {
      setIsProcessing(true)
      setProcessedCount(0)

      const photoIds = Array.from(selectedPhotos)
      
      // Chamada para processar em batch
      const result = await batchProcessAlbum(album.id, photoIds)

      toast.success('Fotos processadas com sucesso!', {
        description: `${result.processed} fotos melhoradas com IA`
      })

      setProcessedCount(result.processed)
      setTimeout(() => {
        onClose()
        onSuccess?.()
      }, 1500)
    } catch (error) {
      console.error('Error processing photos:', error)
      const errorMessage = error instanceof Error ? error.message : 'Erro ao processar fotos'
      toast.error('Erro ao processar fotos', {
        description: errorMessage
      })
    } finally {
      setIsProcessing(false)
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-purple-500" />
            Nano Banana - Melhorar Fotos com IA
          </DialogTitle>
          <DialogDescription>
            Selecione as fotos que deseja melhorar. A IA ajustará iluminação, cores e contraste.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Status Card */}
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Status do Serviço</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Plano</span>
                <Badge variant="outline">Pro</Badge>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Limite mensal</span>
                <span className="font-medium">500 fotos</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Fotos selecionadas</span>
                <span className="font-medium">{selectedPhotos.size} de {photos.length}</span>
              </div>
            </CardContent>
          </Card>

          {/* Info Card */}
          <Card className="bg-blue-50 border-blue-200">
            <CardContent className="pt-4">
              <div className="flex gap-3">
                <AlertCircle className="h-5 w-5 text-blue-600 flex-shrink-0 mt-0.5" />
                <div className="text-sm">
                  <p className="font-medium text-blue-900">Como funciona:</p>
                  <ul className="mt-2 space-y-1 text-blue-800">
                    <li>✓ Melhora automática de iluminação, cores e contraste</li>
                    <li>✓ Processamento rápido em batch</li>
                    <li>✓ Fotos originais são preservadas</li>
                  </ul>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Photo Selection */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold">Selecionar Fotos ({selectedPhotos.size}/{photos.length})</h3>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleSelectAll}
                >
                  Selecionar Todas
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleDeselectAll}
                >
                  Desselecionar Todas
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-2 max-h-64 overflow-y-auto rounded-lg border border-border p-2 bg-muted/50">
              {photos.map(photo => (
                <button
                  key={photo.id}
                  onClick={() => handleTogglePhoto(photo.id)}
                  className={`relative aspect-square rounded-lg overflow-hidden border-2 transition-all ${
                    selectedPhotos.has(photo.id)
                      ? 'border-purple-500 ring-2 ring-purple-200'
                      : 'border-border hover:border-purple-300'
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={photo.thumbnailUrl || '/placeholder.svg'}
                    alt="Foto"
                    className="w-full h-full object-cover"
                  />
                  {selectedPhotos.has(photo.id) && (
                    <div className="absolute inset-0 bg-purple-500/20 flex items-center justify-center">
                      <CheckCircle className="h-6 w-6 text-purple-600" />
                    </div>
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* Processing Status */}
          {isProcessing && processedCount > 0 && (
            <Card className="bg-green-50 border-green-200">
              <CardContent className="pt-4">
                <div className="flex items-center gap-2">
                  <CheckCircle className="h-5 w-5 text-green-600" />
                  <span className="text-sm text-green-800">
                    {processedCount} foto{processedCount !== 1 ? 's' : ''} processada{processedCount !== 1 ? 's' : ''} com sucesso!
                  </span>
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Actions */}
        <div className="flex gap-2 justify-end">
          <Button variant="outline" onClick={onClose} disabled={isProcessing}>
            Cancelar
          </Button>
          <Button
            onClick={handleProcess}
            disabled={isProcessing || selectedPhotos.size === 0}
            className="bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600"
          >
            {isProcessing ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Processando...
              </>
            ) : (
              <>
                <Sparkles className="mr-2 h-4 w-4" />
                Melhorar {selectedPhotos.size > 0 ? `${selectedPhotos.size} Foto${selectedPhotos.size !== 1 ? 's' : ''}` : 'Fotos'}
              </>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
