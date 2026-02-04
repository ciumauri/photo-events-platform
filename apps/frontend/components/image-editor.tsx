"use client"

import { useState, useEffect, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Alert, AlertDescription } from "@/components/ui/alert"
import {
  DialogRoot as Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { toast } from "@/lib/utils/toast"
import { editImage } from "@/lib/api/photo-ai"
import { fetchPhotoOriginalImage } from "@/lib/api/photos"
import {
  Sparkles,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Wand2,
  Image as ImageIcon,
  Download,
  X,
  RefreshCw,
} from "lucide-react"
import Image from "next/image"
import { Separator } from "@/components/ui/separator"
import { Badge } from "@/components/ui/badge"

interface ImageEditorProps {
  photo: {
    id: string
    originalUrl: string
    thumbnailUrl?: string
  }
  isOpen: boolean
  onClose: () => void
  onSuccess?: (editedImageBase64: string) => void
}

const DEFAULT_PROMPTS = [
  "Melhore a iluminação, cores e contraste",
  "Ajuste o brilho e saturação",
  "Melhore a nitidez e foco",
  "Ajuste o balanço de branco",
  "Aumente o contraste e a vivacidade das cores",
  "Otimize para impressão",
]

export function ImageEditor({
  photo,
  isOpen,
  onClose,
  onSuccess,
}: ImageEditorProps) {
  const [prompt, setPrompt] = useState(DEFAULT_PROMPTS[0])
  const [customPrompt, setCustomPrompt] = useState("")
  const [isProcessing, setIsProcessing] = useState(false)
  const [originalImageBase64, setOriginalImageBase64] = useState<string | null>(null)
  const [editedImageBase64, setEditedImageBase64] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [progress, setProgress] = useState(0)
  const imageRef = useRef<HTMLImageElement>(null)

  // Carregar imagem original (sem marca d'água) em base64 quando modal abre
  useEffect(() => {
    if (isOpen && (photo.id || photo.originalUrl)) {
      loadImageAsBase64(photo)
    }
  }, [isOpen, photo.id, photo.originalUrl])

  // Reset quando fecha
  useEffect(() => {
    if (!isOpen) {
      setPrompt(DEFAULT_PROMPTS[0])
      setCustomPrompt("")
      setEditedImageBase64(null)
      setError(null)
      setProgress(0)
    }
  }, [isOpen])

  const loadImageAsBase64 = async (
    p: { id: string; originalUrl: string; thumbnailUrl?: string }
  ) => {
    setError(null)
    try {
      let blob: Blob
      if (p.id) {
        // Carregar original (sem watermark) via backend — evita CORS e garante a imagem certa
        blob = await fetchPhotoOriginalImage(p.id)
      } else if (p.originalUrl) {
        const response = await fetch(p.originalUrl)
        if (!response.ok) throw new Error(response.statusText)
        blob = await response.blob()
      } else {
        setError("Nenhuma imagem disponível")
        return
      }
      const reader = new FileReader()
      reader.onloadend = () => {
        setOriginalImageBase64(reader.result as string)
      }
      reader.readAsDataURL(blob)
    } catch (err) {
      console.error("Erro ao carregar imagem:", err)
      setError(err instanceof Error ? err.message : "Erro ao carregar imagem")
    }
  }


  const handleEdit = async () => {
    if (!originalImageBase64) {
      setError("Imagem não carregada")
      return
    }

    const finalPrompt = customPrompt.trim() || prompt
    if (!finalPrompt) {
      setError("Digite um prompt para editar a imagem")
      return
    }

    setIsProcessing(true)
    setError(null)
    setProgress(0)
    setEditedImageBase64(null)

    // Simular progresso
    const progressInterval = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 90) {
          clearInterval(progressInterval)
          return prev
        }
        return prev + 10
      })
    }, 500)

    try {
      const result = await editImage(finalPrompt, originalImageBase64)
      
      clearInterval(progressInterval)
      setProgress(100)

      if (result.success && result.image_b64) {
        setEditedImageBase64(result.image_b64)
        toast.success("Imagem editada com sucesso!", {
          description: "A edição foi aplicada com IA (Hugging Face ou processamento local).",
        })
      } else {
        throw new Error(result.message || "Erro ao editar imagem")
      }
    } catch (err) {
      clearInterval(progressInterval)
      setProgress(0)
      const errorMessage =
        err instanceof Error ? err.message : "Erro ao editar imagem"
      setError(errorMessage)
      toast.error("Erro ao editar imagem", {
        description: errorMessage,
      })
    } finally {
      setIsProcessing(false)
    }
  }

  const handleDownload = () => {
    if (!editedImageBase64) return

    const link = document.createElement("a")
    link.href = editedImageBase64
    link.download = `edited-${photo.id}.png`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)

    toast.success("Download iniciado", {
      description: "A imagem editada está sendo baixada.",
    })
  }

  const handleUseEdited = () => {
    if (editedImageBase64 && onSuccess) {
      onSuccess(editedImageBase64)
      onClose()
    }
  }

  const handleReset = () => {
    setEditedImageBase64(null)
    setError(null)
    setProgress(0)
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-5xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Wand2 className="h-5 w-5 text-purple-500" />
            Editor de Imagem com IA
          </DialogTitle>
          <DialogDescription>
            Use Hugging Face ou processamento local para melhorar suas fotos.
            Não é necessário configurar API Key — o servidor usa o token do sistema ou Pillow.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          {/* Preview das imagens */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Imagem Original */}
            <Card>
              <CardHeader>
                <CardTitle className="text-sm flex items-center gap-2">
                  <ImageIcon className="h-4 w-4" />
                  Original
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="relative aspect-video w-full bg-secondary rounded-lg overflow-hidden">
                  {originalImageBase64 ? (
                    <Image
                      src={originalImageBase64}
                      alt="Original"
                      fill
                      className="object-contain"
                      unoptimized
                    />
                  ) : (
                    <div className="flex items-center justify-center h-full">
                      <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Imagem Editada */}
            <Card>
              <CardHeader>
                <CardTitle className="text-sm flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-purple-500" />
                  Editada
                  {editedImageBase64 && (
                    <Badge variant="secondary" className="ml-2">
                      Nova
                    </Badge>
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="relative aspect-video w-full bg-secondary rounded-lg overflow-hidden">
                  {editedImageBase64 ? (
                    <Image
                      src={editedImageBase64}
                      alt="Editada"
                      fill
                      className="object-contain"
                      unoptimized
                    />
                  ) : isProcessing ? (
                    <div className="flex flex-col items-center justify-center h-full gap-2">
                      <Loader2 className="h-8 w-8 animate-spin text-purple-500" />
                      <p className="text-sm text-muted-foreground">
                        Processando... {progress}%
                      </p>
                    </div>
                  ) : (
                    <div className="flex items-center justify-center h-full text-muted-foreground">
                      <p className="text-sm">A imagem editada aparecerá aqui</p>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Prompt Selection */}
          <div className="space-y-4">
            <div>
              <Label>Prompt de edição</Label>
              <p className="text-xs text-muted-foreground mb-2">
                Escolha um prompt pré-definido ou crie um personalizado
              </p>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-2 mb-3">
                {DEFAULT_PROMPTS.map((defaultPrompt) => (
                  <Button
                    key={defaultPrompt}
                    variant={prompt === defaultPrompt ? "default" : "outline"}
                    size="sm"
                    onClick={() => {
                      setPrompt(defaultPrompt)
                      setCustomPrompt("")
                    }}
                    className="text-xs h-auto py-2 px-3 whitespace-normal"
                    disabled={isProcessing}
                  >
                    {defaultPrompt}
                  </Button>
                ))}
              </div>
              <Textarea
                placeholder="Ou digite seu próprio prompt personalizado..."
                value={customPrompt}
                onChange={(e) => {
                  setCustomPrompt(e.target.value)
                  if (e.target.value.trim()) {
                    setPrompt("")
                  }
                }}
                disabled={isProcessing}
                rows={3}
                className="resize-none"
              />
            </div>

            {error && (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            {/* Actions */}
            <div className="flex gap-2 flex-wrap">
              <Button
                onClick={handleEdit}
                disabled={isProcessing || !originalImageBase64}
                className="flex-1 min-w-[120px]"
              >
                {isProcessing ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Processando...
                  </>
                ) : (
                  <>
                    <Wand2 className="mr-2 h-4 w-4" />
                    Editar Imagem
                  </>
                )}
              </Button>

              {editedImageBase64 && (
                <>
                  <Button
                    variant="outline"
                    onClick={handleReset}
                    disabled={isProcessing}
                  >
                    <RefreshCw className="mr-2 h-4 w-4" />
                    Nova Edição
                  </Button>
                  <Button
                    variant="outline"
                    onClick={handleDownload}
                    disabled={isProcessing}
                  >
                    <Download className="mr-2 h-4 w-4" />
                    Download
                  </Button>
                  {onSuccess && (
                    <Button
                      onClick={handleUseEdited}
                      disabled={isProcessing}
                      className="bg-green-600 hover:bg-green-700"
                    >
                      <CheckCircle2 className="mr-2 h-4 w-4" />
                      Usar Esta Versão
                    </Button>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
