"use client"

import { useState, useRef, useEffect } from "react"
import { useRouter } from "next/navigation"
import { toast } from "@/lib/utils/toast"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { Upload, CheckCircle2, AlertCircle, Loader2, Sparkles } from "lucide-react"
import { uploadPhoto, type AIUploadStyle } from "../lib/api/upload-photo"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { useAuth } from "@/lib/contexts/auth-context"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"

interface PhotoUploadProps {
  albumId: string
  onUploadSuccess?: () => void
}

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
      
      // Mensagem baseada no resultado real do processamento
      if (treatWithAI && processedCount > 0) {
        toast.success("Fotos enviadas e processadas com IA!", {
          description: `${successfulUploads.length} foto(s) enviadas, ${processedCount} processada(s) com IA.`,
        })
      } else if (treatWithAI && skippedCount > 0) {
        toast.warning("Fotos enviadas (IA não disponível)", {
          description: `${successfulUploads.length} foto(s) enviadas, mas o processamento com IA não pôde ser aplicado.`,
        })
      } else {
        toast.success("Fotos enviadas com sucesso!", {
          description: `${successfulUploads.length} foto(s) foram enviadas.`,
        })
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
    <div className="space-y-4">
      {/* Opção de Tratar com IA */}
      <div className="space-y-3 rounded-lg border border-border bg-card p-4">
        <div className="flex items-center gap-3">
          <Checkbox
            id="treat-with-ai"
            checked={treatWithAI}
            onCheckedChange={(checked) => !isUploading && setTreatWithAI(checked as boolean)}
          />
          <Label htmlFor="treat-with-ai" className="cursor-pointer flex-1 m-0">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-purple-500" />
              <div>
                <p className="font-semibold text-sm">Tratar imagens com IA</p>
                <p className="text-xs text-muted-foreground">
                  Melhoria automática ou estilo (P&B, sépia) — sem limite de requisições
                </p>
              </div>
            </div>
          </Label>
        </div>
        {treatWithAI && (
          <div className="pl-7 space-y-2">
            <p className="text-xs font-medium text-muted-foreground">Estilo do tratamento:</p>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant={aiStyle === "enhance" ? "default" : "outline"}
                size="sm"
                onClick={() => !isUploading && setAiStyle("enhance")}
                disabled={isUploading}
              >
                Normal (melhorar)
              </Button>
              <Button
                type="button"
                variant={aiStyle === "grayscale" ? "default" : "outline"}
                size="sm"
                onClick={() => !isUploading && setAiStyle("grayscale")}
                disabled={isUploading}
              >
                P&B
              </Button>
              <Button
                type="button"
                variant={aiStyle === "sepia" ? "default" : "outline"}
                size="sm"
                onClick={() => !isUploading && setAiStyle("sepia")}
                disabled={isUploading}
              >
                Sépia
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Botão de Upload */}
      <div className="flex items-center gap-4">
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
          variant="default"
          className="flex-1"
        >
          {isUploading ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Enviando... {Math.round(uploadProgress)}%
            </>
          ) : (
            <>
              <Upload className="mr-2 h-4 w-4" />
              Selecionar e Enviar Fotos
            </>
          )}
        </Button>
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

      {uploadedFiles.length > 0 && !isUploading && (
        <div className="space-y-3">
          {/* Sucesso do upload */}
          <div className="rounded-lg bg-green-50 dark:bg-green-900/20 p-4 border border-green-200 dark:border-green-800">
            <div className="flex items-center gap-2 text-sm text-green-700 dark:text-green-400">
              <CheckCircle2 className="h-5 w-5" />
              <div>
                <p className="font-semibold">{uploadedFiles.length} foto(s) enviadas com sucesso!</p>
              </div>
            </div>
          </div>

          {/* Status do processamento com IA */}
          {treatWithAI ? (
            <div className="rounded-lg bg-purple-50 dark:bg-purple-900/20 p-4 border border-purple-200 dark:border-purple-800">
              <div className="flex items-start gap-3">
                <Sparkles className="h-5 w-5 text-purple-600 dark:text-purple-400 mt-0.5 shrink-0" />
                <div className="text-sm text-purple-900 dark:text-purple-100">
                  <p className="font-semibold">Tratamento com IA ativado ✓</p>
                  {isUploading ? (
                    <>
                      <p className="text-xs mt-1 text-purple-700 dark:text-purple-300">
                        As fotos serão processadas automaticamente no servidor
                      </p>
                      <p className="text-xs mt-2 font-mono bg-purple-100 dark:bg-purple-900/40 p-2 rounded">
                        Status: {uploadProgress < 100 ? "Enviando e processando..." : "Concluído"}
                      </p>
                    </>
                  ) : (
                    <>
                      {aiProcessedCount > 0 ? (
                        <p className="text-xs mt-1 text-green-700 dark:text-green-300">
                          ✅ {aiProcessedCount} foto(s) processada(s) com IA com sucesso!
                        </p>
                      ) : aiSkippedCount > 0 ? (
                        <p className="text-xs mt-1 text-yellow-700 dark:text-yellow-300">
                          ⚠️ {aiSkippedCount} foto(s) enviada(s), mas o processamento com IA não pôde ser aplicado
                        </p>
                      ) : (
                        <p className="text-xs mt-1 text-purple-700 dark:text-purple-300">
                          O servidor pode estar sem HUGGINGFACE_TOKEN ou o processamento local foi usado
                        </p>
                      )}
                    </>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-lg bg-blue-50 dark:bg-blue-900/20 p-4 border border-blue-200 dark:border-blue-800">
              <div className="flex items-start gap-3">
                <Upload className="h-5 w-5 text-blue-600 dark:text-blue-400 mt-0.5 shrink-0" />
                <div className="text-sm text-blue-900 dark:text-blue-100">
                  <p className="font-semibold">Apenas upload (sem IA)</p>
                  <p className="text-xs mt-1 text-blue-700 dark:text-blue-300">
                    Fotos importadas sem processamento de IA
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
