"use client"

import { useState, useRef, useEffect } from "react"
import { useRouter } from "next/navigation"
import { toast } from "@/lib/utils/toast"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { Upload, CheckCircle2, AlertCircle, Loader2, Sparkles } from "lucide-react"
import { uploadPhoto } from "../lib/api/upload-photo"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { useAuth } from "@/lib/contexts/auth-context"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { getGeminiApiKeyStatus } from "@/lib/api/auth"
import { GeminiApiKeySettings } from "./gemini-api-key-settings"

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
  const [treatWithAI, setTreatWithAI] = useState(false) // Por padrão DESMARCADO
  const [aiProcessedCount, setAiProcessedCount] = useState(0)
  const [aiSkippedCount, setAiSkippedCount] = useState(0)
  const [hasApiKey, setHasApiKey] = useState<boolean | null>(null) // null = ainda verificando
  const [isCheckingApiKey, setIsCheckingApiKey] = useState(true)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Verificar se usuário tem API Key cadastrada
  useEffect(() => {
    const checkApiKey = async () => {
      if (!isAuthenticated || !user) {
        setIsCheckingApiKey(false)
        setHasApiKey(false)
        return
      }

      try {
        setIsCheckingApiKey(true)
        const status = await getGeminiApiKeyStatus()
        setHasApiKey(status.has_api_key)
        // Se não tem API Key, garantir que está desmarcado
        if (!status.has_api_key) {
          setTreatWithAI(false)
        }
      } catch (err) {
        console.error("Erro ao verificar API Key:", err)
        setHasApiKey(false)
        setTreatWithAI(false) // Desmarcar se erro
      } finally {
        setIsCheckingApiKey(false)
      }
    }

    checkApiKey()
  }, [isAuthenticated, user])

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
          const uploadResponse = await uploadPhoto(albumId, file, treatWithAI)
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
          console.error(`Erro ao fazer upload de ${file.name}:`, err)
          throw err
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
          description: `${successfulUploads.length} foto(s) enviadas, mas não foi possível processar com IA. Configure uma API Key em /api/auth/gemini-api-key`,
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
      const errorMessage = err instanceof Error ? err.message : "Erro ao fazer upload"
      setError(errorMessage)
      toast.error("Erro ao fazer upload", {
        description: errorMessage,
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
      {/* Opção de Tratar com IA - ANTES do upload */}
      {isCheckingApiKey ? (
        <div className="flex items-center gap-3 rounded-lg border border-border bg-card p-4">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            Verificando configuração de IA...
          </div>
        </div>
      ) : hasApiKey ? (
        <div className="flex items-center gap-3 rounded-lg border border-border bg-card p-4">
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
                  As fotos serão melhoradas automaticamente (iluminação, cores, contraste)
                </p>
              </div>
            </div>
          </Label>
        </div>
      ) : (
        <Alert className="bg-yellow-50 dark:bg-yellow-900/20 border-yellow-200 dark:border-yellow-800">
          <AlertCircle className="h-4 w-4 text-yellow-600 dark:text-yellow-400" />
          <AlertDescription className="text-yellow-800 dark:text-yellow-200">
            <div className="flex items-center justify-between gap-4">
              <div className="flex-1">
                <p className="font-semibold text-sm mb-1">
                  Configure sua API Key do Google Gemini para usar IA
                </p>
                <p className="text-xs">
                  Para melhorar suas fotos automaticamente com IA, você precisa configurar sua própria API Key do Google Gemini.
                </p>
              </div>
              <GeminiApiKeySettings onApiKeySaved={() => {
                // Recarregar status após salvar
                getGeminiApiKeyStatus().then(status => {
                  setHasApiKey(status.has_api_key)
                })
              }} />
            </div>
          </AlertDescription>
        </Alert>
      )}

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
                          ⚠️ {aiSkippedCount} foto(s) enviada(s), mas IA não está disponível. Configure uma API Key em /api/auth/gemini-api-key
                        </p>
                      ) : (
                        <p className="text-xs mt-1 text-purple-700 dark:text-purple-300">
                          Configure uma API Key em /api/auth/gemini-api-key para usar IA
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
