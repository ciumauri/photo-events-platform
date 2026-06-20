"use client"

import { useState, useRef, useEffect } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { toast } from "@/lib/utils/toast"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { Upload, AlertCircle, Loader2, Sparkles, Check, XCircle } from "lucide-react"
import { uploadPhoto, type AIUploadStyle } from "../lib/api/upload-photo"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { useAuth } from "@/lib/contexts/auth-context"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"

const ACCEPTED_TYPES = "image/jpeg,image/png,image/heic,image/webp"
/** Uploads paralelos por lote (rate limit de upload é mais alto que o global). */
const UPLOAD_BATCH_SIZE = 8
const UPLOAD_MAX_RETRIES = 5

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function uploadPhotoWithRetry(
  albumId: string,
  file: File,
  treatWithAI: boolean,
  aiStyle: AIUploadStyle
) {
  let lastError: Error | null = null
  for (let attempt = 0; attempt < UPLOAD_MAX_RETRIES; attempt += 1) {
    try {
      return await uploadPhoto(albumId, file, treatWithAI, aiStyle)
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err))
      const status =
        err instanceof Error && "status" in err ? (err as Error & { status?: number }).status : undefined
      if (status !== 429 && status !== 503 && status !== 502) {
        throw lastError
      }
      await sleep(800 * (attempt + 1))
    }
  }
  throw lastError ?? new Error("Erro ao fazer upload")
}

function fileSelectionKey(file: File): string {
  return `${file.name}:${file.size}:${file.lastModified}`
}

function dedupeSelectedFiles(files: File[]): { unique: File[]; skipped: number } {
  const seen = new Set<string>()
  const unique: File[] = []
  let skipped = 0
  for (const file of files) {
    const key = fileSelectionKey(file)
    if (seen.has(key)) {
      skipped += 1
      continue
    }
    seen.add(key)
    unique.push(file)
  }
  return { unique, skipped }
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

type UploadItemStatus = "pending" | "uploading" | "done" | "error"
interface UploadItem {
  file: File
  objectUrl: string
  status: UploadItemStatus
  errorMessage?: string
}

export interface UploadedPhotoPreview {
  id: string
  previewUrl: string
  watermarkUrl?: string | null
  thumbnailUrl?: string | null
  processingStatus?: string
}

interface PhotoUploadProps {
  albumId: string
  onPhotoUploaded?: (photo: UploadedPhotoPreview) => void
  onUploadSuccess?: () => void | Promise<void>
  /** No desktop, texto e opção de IA ficam na mesma linha; no mobile, opção de IA fica embaixo */
  instructionText?: string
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

export function PhotoUpload({ albumId, onPhotoUploaded, onUploadSuccess, instructionText }: PhotoUploadProps) {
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
  const [uploadItems, setUploadItems] = useState<UploadItem[] | null>(null)
  const [isFinalizing, setIsFinalizing] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const objectUrlsRef = useRef<string[]>([])

  const hasAiAccess = user?.plan != null && user.plan !== "FREE"

  useEffect(() => {
    return () => {
      objectUrlsRef.current.forEach((url) => URL.revokeObjectURL(url))
      objectUrlsRef.current = []
    }
  }, [])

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
    const incoming = Array.from(fileList).filter((f) => f.type.startsWith("image/"))
    if (incoming.length === 0) return

    const { unique: files, skipped: skippedInSelection } = dedupeSelectedFiles(incoming)
    if (files.length === 0) {
      toast.error("Todas as fotos selecionadas são duplicadas na mesma seleção.")
      return
    }
    if (skippedInSelection > 0) {
      toast.warning(
        `${skippedInSelection} foto${skippedInSelection === 1 ? "" : "s"} duplicada${skippedInSelection === 1 ? "" : "s"} ignorada${skippedInSelection === 1 ? "" : "s"} na seleção.`
      )
    }

    objectUrlsRef.current.forEach((url) => URL.revokeObjectURL(url))
    objectUrlsRef.current = []
    const urls = files.map((f) => URL.createObjectURL(f))
    objectUrlsRef.current = urls

    setError(null)
    setIsUploading(true)
    setUploadProgress(0)
    setUploadedPhotoIds([])
    setAiProcessedCount(0)
    setAiSkippedCount(0)
    setUploadItems(files.map((file, i) => ({ file, objectUrl: urls[i], status: "pending" as const })))

    const successfulUploads: string[] = []
    const photoIds: string[] = []
    let processedCount = 0
    let skippedCount = 0
    let duplicateCount = 0

    const setItemStatus = (index: number, status: UploadItemStatus, errorMessage?: string) => {
      setUploadItems((prev) => {
        if (!prev) return prev
        const next = [...prev]
        next[index] = { ...next[index], status, errorMessage }
        return next
      })
    }

    try {
      for (let batchStart = 0; batchStart < files.length; batchStart += UPLOAD_BATCH_SIZE) {
        const batch = files.slice(batchStart, batchStart + UPLOAD_BATCH_SIZE)
        batch.forEach((_, idx) => setItemStatus(batchStart + idx, "uploading"))

        const batchPromises = batch.map(async (file, idx) => {
          const fileIndex = batchStart + idx
          const objectUrl = urls[fileIndex]
          try {
            const uploadResponse = await uploadPhotoWithRetry(albumId, file, treatWithAI, aiStyle)
            successfulUploads.push(file.name)
            photoIds.push(uploadResponse.id)
            setUploadedFiles((prev) => [...prev, file.name])
            setItemStatus(fileIndex, "done")
            setUploadProgress(((fileIndex + 1) / files.length) * 100)
            objectUrlsRef.current = objectUrlsRef.current.filter((u) => u !== objectUrl)
            onPhotoUploaded?.({
              id: uploadResponse.id,
              previewUrl: objectUrl,
              watermarkUrl: uploadResponse.watermark_url,
              thumbnailUrl: uploadResponse.thumbnail_url,
              processingStatus: uploadResponse.processing_status,
            })
            return {
              processed: Boolean(uploadResponse.ai_processed),
              skipped: treatWithAI && !uploadResponse.ai_processed,
              duplicate: false,
            }
          } catch (err) {
            const status =
              err instanceof Error && "status" in err ? (err as Error & { status?: number }).status : undefined
            const message = err instanceof Error ? err.message : "Erro ao fazer upload"
            if (status === 409) {
              duplicateCount += 1
              setItemStatus(fileIndex, "error", "Foto já enviada neste álbum")
              setUploadProgress(((fileIndex + 1) / files.length) * 100)
              return { processed: false, skipped: false, duplicate: true }
            }
            throw err
          }
        })

        const results = await Promise.all(batchPromises)
        results.forEach((r) => {
          if (r.processed) processedCount++
          if (r.skipped) skippedCount++
        })
      }
      setUploadProgress(100)
      setAiProcessedCount(processedCount)
      setAiSkippedCount(skippedCount)

      if (duplicateCount > 0 && successfulUploads.length === 0) {
        setError("Todas as fotos selecionadas já existem neste álbum.")
        toast.error("Fotos duplicadas", {
          description: "Estas imagens já foram enviadas para este álbum.",
        })
      } else if (duplicateCount > 0) {
        toast.warning(
          `${duplicateCount} foto${duplicateCount === 1 ? "" : "s"} ignorada${duplicateCount === 1 ? "" : "s"} por já existirem no álbum.`
        )
      }

      if (successfulUploads.length === 0) {
        setIsFinalizing(false)
        setUploadItems(null)
        return
      }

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

      setIsFinalizing(true)
      try {
        await onUploadSuccess?.()
      } finally {
        setIsFinalizing(false)
        setUploadItems(null)
        objectUrlsRef.current.forEach((url) => URL.revokeObjectURL(url))
        objectUrlsRef.current = []
      }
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
      setUploadItems((prev) => {
        if (!prev) return prev
        return prev.map((item) =>
          item.status === "uploading" ? { ...item, status: "error" as const, errorMessage: userDescription } : item
        )
      })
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

  const aiBlock = hasAiAccess ? (
    <div className="rounded-xl border border-border bg-card p-3 sm:p-4">
      <div className="flex items-start gap-2 sm:gap-3">
        <Checkbox
          id="treat-with-ai"
          checked={treatWithAI}
          onCheckedChange={(checked) => !isUploading && setTreatWithAI(checked as boolean)}
          className="mt-0.5 sm:mt-1 shrink-0"
        />
        <Label htmlFor="treat-with-ai" className="cursor-pointer flex-1 m-0 min-w-0">
          <div className="flex items-start gap-2">
            <Sparkles className="h-4 w-4 sm:h-5 sm:w-5 text-brand shrink-0" />
            <div className="min-w-0">
              <p className="font-semibold text-xs sm:text-sm">Tratar imagens com IA</p>
              <p className="text-[11px] sm:text-xs text-muted-foreground">
                Realce automático ao enviar.
              </p>
            </div>
          </div>
        </Label>
      </div>
    </div>
  ) : (
    <div className="rounded-xl border border-border bg-muted/50 p-3 sm:p-4 flex flex-wrap items-center gap-x-3 gap-y-2">
      <p className="text-xs sm:text-sm text-muted-foreground">
        <Sparkles className="inline h-3.5 w-3.5 mr-1 text-brand" />
        Tratamento com IA disponível em planos PRO. Faça upgrade para usar.{" "}
        <Link href="/planos" className="underline cursor-pointer text-brand hover:text-brand">
          Ver planos
        </Link>
      </p>
    </div>
  )

  return (
    <div className="w-full max-w-full min-w-0 space-y-3 sm:space-y-4 overflow-hidden">
      {/* Desktop: texto e opção de IA na mesma linha. Mobile: texto em cima, opção de IA embaixo */}
      {instructionText ? (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4 sm:mb-0">
          <div className="w-full sm:w-auto sm:shrink-0 order-1 flex sm:items-center">{aiBlock}</div>
          <p className="text-sm text-muted-foreground flex-1 min-w-0 order-2">{instructionText}</p>
        </div>
      ) : (
        aiBlock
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
        className={`w-full min-w-0 rounded-xl border-2 border-dashed p-4 sm:p-6 space-y-3 sm:space-y-4 transition-colors overflow-hidden ${isDragging
            ? "border-brand bg-brand/10"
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
        <div className="flex flex-col items-center justify-center gap-2 text-center min-w-0">
          {isUploading ? (
            <>
              <Loader2 className="h-10 w-10 shrink-0 text-brand animate-spin" />
              <p className="text-sm font-medium min-w-0 truncate max-w-full px-1">Enviando… {Math.round(uploadProgress)}%</p>
            </>
          ) : (
            <>
              <Upload className="h-10 w-10 shrink-0 text-muted-foreground" />
              <p className="text-sm text-muted-foreground min-w-0 max-w-full px-1 wrap-break-word">
                Arraste aqui ou{" "}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    fileInputRef.current?.click()
                  }}
                  className="font-medium text-brand underline underline-offset-2 hover:text-brand cursor-pointer"
                >
                  selecione as fotos
                </button>
              </p>
            </>
          )}
        </div>
        <p className="text-[11px] sm:text-xs text-muted-foreground text-center wrap-break-word min-w-0">JPG, PNG, HEIC (até 50MB)</p>
      </div>

      {uploadItems && uploadItems.length > 0 && (
        <div className="w-full max-w-full min-w-0 rounded-xl border border-border bg-muted/30 p-3 sm:p-4 space-y-3 overflow-hidden">
          {(isUploading || isFinalizing) && (
            <div className="rounded-lg bg-primary/10 text-primary px-3 py-2 text-sm font-medium wrap-break-word flex items-center gap-2">
              {isFinalizing ? (
                <>
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                  Finalizando upload... Atualizando álbum.
                </>
              ) : (
                <>Enviando {uploadItems.length} arquivo{uploadItems.length !== 1 ? "s" : ""}</>
              )}
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-medium">
              {isUploading ? "Envio em andamento" : "Resumo do envio"}
            </span>
            <span className="text-sm text-muted-foreground">
              {uploadItems.length} arquivo{uploadItems.length !== 1 ? "s" : ""}
            </span>
            {uploadItems.some((i) => i.status === "done") && (
              <span className="text-xs bg-green-500/15 text-green-700 dark:text-green-400 px-2 py-0.5 rounded-full">
                {uploadItems.filter((i) => i.status === "done").length} enviado{uploadItems.filter((i) => i.status === "done").length !== 1 ? "s" : ""}
              </span>
            )}
            {uploadItems.some((i) => i.status === "error") && (
              <span className="text-xs bg-destructive/15 text-destructive px-2 py-0.5 rounded-full">
                com erro
              </span>
            )}
          </div>
          {isUploading && (
            <>
              <Progress value={uploadProgress} className="h-2 min-w-0" />
              <div className="flex flex-col gap-0.5 text-xs text-muted-foreground">
                <span className="wrap-break-word">
                  Enviando: {Math.round(uploadProgress)}% / {uploadItems.filter((i) => i.status === "done").length} de {uploadItems.length} arquivos enviados
                </span>
                <span>{formatFileSize(uploadItems.reduce((acc, i) => acc + i.file.size, 0))} total</span>
              </div>
            </>
          )}
          <p className="text-xs text-muted-foreground wrap-break-word max-w-full min-w-0">
            No mobile: role para baixo. No desktop: role para o lado. Abaixo: fotos do álbum.
          </p>
          {/* Mobile: grid 2 colunas + scroll vertical. Desktop: faixa horizontal com scroll */}
          <div className="w-full max-w-full min-w-0 grid grid-cols-2 gap-2 max-h-52 overflow-y-auto overflow-x-hidden rounded-lg border border-border/50 bg-background/50 p-2 sm:grid-cols-none sm:flex sm:flex-nowrap sm:gap-3 sm:max-h-none sm:overflow-x-auto sm:overflow-y-hidden sm:p-3 sm:pb-2">
            {uploadItems.map((item, idx) => (
              <div
                key={idx}
                className="min-w-0 flex flex-col gap-0.5 sm:gap-1 sm:w-28 sm:shrink-0"
              >
                <div className="relative w-full aspect-square rounded-lg border border-border overflow-hidden bg-muted/50 shrink-0 sm:w-28 sm:h-28 sm:aspect-auto sm:flex-none">
                  <img
                    src={item.objectUrl}
                    alt=""
                    width={112}
                    height={112}
                    className="h-full w-full object-cover object-center"
                    decoding="async"
                    draggable={false}
                  />
                  <div className="absolute inset-0 flex items-center justify-center bg-black/40">
                    {item.status === "pending" && (
                      <div className="h-5 w-5 sm:h-6 sm:w-6 rounded-full border-2 border-white/60 border-t-transparent animate-spin" />
                    )}
                    {item.status === "uploading" && (
                      <Loader2 className="h-5 w-5 sm:h-6 sm:w-6 text-white animate-spin" />
                    )}
                    {item.status === "done" && (
                      <div className="rounded-full bg-green-500 p-0.5 sm:p-1">
                        <Check className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-white" />
                      </div>
                    )}
                    {item.status === "error" && (
                      <div className="rounded-full bg-destructive p-0.5 sm:p-1" title={item.errorMessage}>
                        <XCircle className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-white" />
                      </div>
                    )}
                  </div>
                </div>
                <p className="text-[10px] sm:text-xs text-muted-foreground truncate w-full min-w-0" title={item.file.name}>
                  {item.file.name}
                </p>
                <p className="text-[10px] text-muted-foreground/80 whitespace-nowrap min-w-0 overflow-hidden text-ellipsis">
                  {formatFileSize(item.file.size)}
                </p>
              </div>
            ))}
          </div>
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
