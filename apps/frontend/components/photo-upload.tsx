"use client"

import { useState, useRef } from "react"
import Link from "next/link"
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

const ACCEPTED_TYPES = "image/jpeg,image/png,image/heic,image/webp"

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
  const [isDragging, setIsDragging] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const hasAiAccess = user?.plan != null && user.plan !== "FREE"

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

  const processFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList).filter((f) => f.type.startsWith("image/"))
    if (files.length === 0) return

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
          if (uploadResponse.ai_processed) {
            processedCount++
          } else if (treatWithAI) {
            skippedCount++
          }
        } catch (err) {
          if (err instanceof Error) throw err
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

      await new Promise((resolve) => setTimeout(resolve, 1000))
      onUploadSuccess?.()
    } catch (err) {
      const rawMessage = err instanceof Error ? err.message : "Erro ao fazer upload"
      const status = err instanceof Error && "status" in err ? (err as Error & { status?: number }).status : undefined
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
      toast.error(userTitle, { description: userDescription })
    } finally {
      setIsUploading(false)
      if (fileInputRef.current) fileInputRef.current.value = ""
    }
  }

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files || files.length === 0) return
    processFiles(files)
  }

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (!isUploading) setIsDragging(true)
  }

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)
    if (isUploading) return
    const files = e.dataTransfer.files
    if (files.length > 0) processFiles(files)
  }

  return (
    <div className="space-y-3 sm:space-y-4">
      {/* Opção de Tratar com IA - apenas planos pagos (PRO ou superior) */}
      {hasAiAccess ? (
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
      ) : (
        <div className="rounded-xl border border-border bg-muted/50 p-3 sm:p-4 flex flex-wrap items-center gap-x-3 gap-y-2">
          <p className="text-xs sm:text-sm text-muted-foreground">
            <Sparkles className="inline h-3.5 w-3.5 mr-1 text-purple-500" />
            Tratamento com IA disponível em planos PRO. Faça upgrade para usar.{" "}
            <Link href="/planos" className="underline cursor-pointer text-purple-500 hover:text-purple-400">
              Ver planos
            </Link>
          </p>
        </div>
      )}

      {/* Zona de arrastar e soltar + botão */}
      <div
        role="button"
        tabIndex={0}
        onClick={() => !isUploading && fileInputRef.current?.click()}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault()
            if (!isUploading) fileInputRef.current?.click()
          }
        }}
        className={`rounded-xl border-2 border-dashed p-4 sm:p-6 space-y-3 sm:space-y-4 transition-colors ${isDragging
            ? "border-purple-500 bg-purple-500/10"
            : "border-border hover:border-muted-foreground/40"
          } ${isUploading ? "pointer-events-none opacity-90" : "cursor-pointer"}`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept={ACCEPTED_TYPES}
          multiple
          onChange={handleFileSelect}
          disabled={isUploading}
          className="hidden"
          id="photo-upload-input"
          aria-label="Selecionar fotos"
        />
        <div className="flex flex-col items-center justify-center gap-2 text-center">
          {isUploading ? (
            <>
              <Loader2 className="h-10 w-10 text-purple-500 animate-spin" />
              <p className="text-sm font-medium">Enviando... {Math.round(uploadProgress)}%</p>
            </>
          ) : (
            <>
              <Upload className="h-10 w-10 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">
                Arraste aqui ou{" "}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    fileInputRef.current?.click()
                  }}
                  className="font-medium text-purple-500 underline underline-offset-2 hover:text-purple-600"
                >
                  selecione as fotos
                </button>
              </p>
            </>
          )}
        </div>
        <p className="text-[11px] sm:text-xs text-muted-foreground text-center">JPG, PNG, HEIC (até 50MB)</p>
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
