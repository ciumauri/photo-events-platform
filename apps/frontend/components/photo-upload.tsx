"use client"

import { useState, useRef } from "react"
import { useRouter } from "next/navigation"
import { toast } from "@/lib/utils/toast"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { Upload, AlertCircle, Loader2, Sparkles } from "lucide-react"
import { uploadPhoto, type AIUploadStyle } from "../lib/api/upload-photo"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { useAuth } from "@/lib/contexts/auth-context"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"

interface PhotoUploadProps {
  albumId: string
  onUploadSuccess?: () => void
}

const AI_STYLE_OPTIONS: { value: AIUploadStyle; label: string }[] = [
  {
    value: "enhance",
    label: "Realce automático",
  },
  {
    value: "grayscale",
    label: "P&B",
  },
  {
    value: "sepia",
    label: "Sépia",
  },
]

export function PhotoUpload({ albumId, onUploadSuccess }: PhotoUploadProps) {
  const { user, isAuthenticated } = useAuth()
  const router = useRouter()
  const [isUploading, setIsUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [uploadedFiles, setUploadedFiles] = useState<string[]>([])
  const [uploadedPhotoIds, setUploadedPhotoIds] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)
  const [treatWithAI, setTreatWithAI] = useState(false)
  const [aiStyle, setAiStyle] = useState<AIUploadStyle>("enhance")
  const [aiProcessedCount, setAiProcessedCount] = useState(0)
  const [aiSkippedCount, setAiSkippedCount] = useState(0)
  const fileInputRef = useRef<HTMLInputElement>(null)

  if (!isAuthenticated || !user) {
    return (
      <Alert variant="destructive">
        <AlertCircle className="h-4 w-4" />
        <AlertDescription>
          Você precisa estar autenticado para fazer upload de fotos.{" "}
          <Button
            variant="link"
            className="h-auto p-0 underline"
            onClick={() => router.push("/login")}
          >
            Fazer login
          </Button>
        </AlertDescription>
      </Alert>
    )
  }

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files || files.length === 0) return

    setError(null)
    setIsUploading(true)
    setUploadProgress(0)
    setUploadedPhotoIds([])
    setAiProcessedCount(0)
    setAiSkippedCount(0)

    const uploadPromises: Promise<void>[] = []
    const successfulUploads: string[] = []
    const photoIds: string[] = []
    let processedCount = 0
    let skippedCount = 0

    for (let i = 0; i < files.length; i++) {
      const file = files[i]
      const fileIndex = i

      const uploadPromise = (async () => {
        try {
          setUploadProgress((fileIndex / files.length) * 100)
          const uploadResponse = await uploadPhoto(albumId, file, treatWithAI, aiStyle)
          successfulUploads.push(file.name)
          photoIds.push(uploadResponse.id)
          setUploadedFiles((prev) => [...prev, file.name])
          
          // Contar quantas foram realmente processadas com IA
          if (uploadResponse.ai_processed) {
            processedCount++
          } else if (treatWithAI) {
            skippedCount++
          }
        } catch (err) {
          if (err instanceof Error) {
            throw err
          }
          throw new Error("Erro ao fazer upload")
        }
      })()

      uploadPromises.push(uploadPromise)
    }

    try {
      await Promise.all(uploadPromises)
      setUploadProgress(100)
      setAiProcessedCount(processedCount)
      setAiSkippedCount(skippedCount)
      
      // Mensagem via toast (notificação que some)
      const styleLabel = AI_STYLE_OPTIONS.find((o) => o.value === aiStyle)?.label ?? aiStyle
      if (treatWithAI && processedCount > 0) {
        toast.success(`${successfulUploads.length} foto(s) enviadas e processadas com IA (${styleLabel})`, {
          description: `${processedCount} processada(s) com sucesso.`,
        })
      } else if (treatWithAI && skippedCount > 0) {
        toast.warning("Fotos enviadas (IA não disponível)", {
          description: `${successfulUploads.length} enviadas, mas o processamento com IA não pôde ser aplicado.`,
        })
      } else {
        toast.success(`${successfulUploads.length} foto(s) enviadas com sucesso!`)
      }
      
      // Aguardar um pouco e recarregar
      await new Promise(resolve => setTimeout(resolve, 1000))
      if (onUploadSuccess) {
        onUploadSuccess()
      }
    } catch (err) {
      const rawMessage = err instanceof Error ? err.message : "Erro ao fazer upload"
      const status = err instanceof Error && "status" in err ? (err as Error & { status?: number }).status : undefined

      // Mensagens amigáveis para erros conhecidos (sem estourar no console)
      let userTitle = "Erro ao fazer upload"
      let userDescription = rawMessage

      if (rawMessage.includes("cota") || rawMessage.toLowerCase().includes("quota")) {
        userTitle = "Limite de cota atingido"
        userDescription = "Verifique sua conta no Google AI Studio ou aguarde e tente novamente."
      } else if (rawMessage.includes("API Key") || rawMessage.includes("inválida") || rawMessage.includes("expirada")) {
        userTitle = "Chave da API inválida"
        userDescription = "Verifique a configuração do servidor (HUGGINGFACE_TOKEN) ou tente novamente."
      } else if (status === 400 && rawMessage.length > 80) {
        userDescription = rawMessage
      }

      setError(userDescription)
      toast.error(userTitle, {
        description: userDescription,
      })
    } finally {
      setIsUploading(false)
      if (fileInputRef.current) {
        fileInputRef.current.value = ""
      }
    }
  }

  return (
    <div className="space-y-3 sm:space-y-4">
      {/* Opção de Tratar com IA */}
      <div className="space-y-3 sm:space-y-4 rounded-xl border border-border bg-card p-3 sm:p-4">
        <div className="flex items-start gap-2 sm:gap-3">
          <Checkbox
            id="treat-with-ai"
            checked={treatWithAI}
            onCheckedChange={(checked) => !isUploading && setTreatWithAI(checked as boolean)}
            className="mt-0.5 sm:mt-1 shrink-0"
          />
          <Label htmlFor="treat-with-ai" className="cursor-pointer flex-1 m-0 min-w-0">
            <div className="flex items-start gap-2">
              <Sparkles className="h-4 w-4 sm:h-5 sm:w-5 text-purple-500 shrink-0" />
              <div className="min-w-0">
                <p className="font-semibold text-xs sm:text-sm">Tratar imagens com IA</p>
                <p className="text-[11px] sm:text-xs text-muted-foreground">
                  Melhoria automática ou estilos P&B / sépia.
                </p>
              </div>
            </div>
          </Label>
        </div>
        {treatWithAI && (
          <div className="space-y-2 pl-6 sm:pl-7">
            <p className="text-[11px] sm:text-xs font-medium text-muted-foreground">Estilo do tratamento</p>
            <div className="flex flex-wrap gap-1.5 sm:gap-2">
              {AI_STYLE_OPTIONS.map((option) => (
                <Button
                  key={option.value}
                  type="button"
                  variant={aiStyle === option.value ? "default" : "outline"}
                  size="sm"
                  className="flex-1 min-w-0 text-[11px] sm:text-xs px-2 sm:px-3 py-1.5 h-auto"
                  onClick={() => !isUploading && setAiStyle(option.value)}
                  disabled={isUploading}
                >
                  {option.label}
                </Button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Botão de Upload */}
      <div className="rounded-xl border border-border p-3 sm:p-4 space-y-2 sm:space-y-3">
        <div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            onChange={handleFileSelect}
            disabled={isUploading}
            className="hidden"
            id="photo-upload-input"
          />
          <Button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isUploading}
            className="w-full text-xs sm:text-sm h-9 sm:h-10"
          >
            {isUploading ? (
              <>
                <Loader2 className="mr-2 h-3.5 w-3.5 sm:h-4 sm:w-4 animate-spin" />
                Enviando... {Math.round(uploadProgress)}%
              </>
            ) : (
              <>
                <Upload className="mr-2 h-3.5 w-3.5 sm:h-4 sm:w-4" />
                <span className="hidden sm:inline">Selecionar e Enviar Fotos</span>
                <span className="sm:hidden">Enviar Fotos</span>
              </>
            )}
          </Button>
        </div>
        <p className="text-[11px] sm:text-xs text-muted-foreground">JPG, PNG, HEIC (até 50MB)</p>
      </div>

      {isUploading && (
        <div className="space-y-2">
          <Progress value={uploadProgress} className="h-2" />
        </div>
      )}

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
    </div>
  )
}
