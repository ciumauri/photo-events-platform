"use client"

import { useState, useRef } from "react"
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
import { batchProcessAlbum } from "@/lib/api/nano-banana"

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
  const [treatWithAI, setTreatWithAI] = useState(true)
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

    const uploadPromises: Promise<void>[] = []
    const successfulUploads: string[] = []
    const photoIds: string[] = []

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
      toast.success("Fotos enviadas com sucesso!", {
        description: `${successfulUploads.length} foto(s) foram enviadas.`,
      })

      // Se marcou para tratar com IA durante upload, NÃO chamar batch process novamente
      // porque já foi processado durante o upload
      if (!treatWithAI && photoIds.length > 0) {
        // Apenas atualizar a lista de fotos
        console.log(`Fotos salvas sem processamento de IA: ${photoIds.length}`)
      } else if (treatWithAI && photoIds.length > 0) {
        console.log(`✨ Fotos já foram processadas com IA durante o upload!`)
        toast.success("Fotos processadas com IA!", {
          description: "O processamento foi feito durante o upload.",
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
          console.error("Erro ao iniciar processamento com IA:", processError)
          // Não falhar o upload se a IA falhar
          toast.warning("Upload OK, mas houve erro ao iniciar processamento com IA", {
            description: "As fotos foram salvas normalmente.",
          })
        }
      }

      setUploadedPhotoIds(photoIds)

      setTimeout(() => {
        setIsUploading(false)
        setUploadProgress(0)
        setUploadedFiles([])
        setUploadedPhotoIds([])
        if (fileInputRef.current) {
          fileInputRef.current.value = ""
        }
        if (onUploadSuccess) {
          onUploadSuccess()
        }
      }, 1000)
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Erro ao fazer upload das fotos"
      setError(errorMessage)
      toast.error("Erro ao enviar fotos", {
        description: errorMessage,
      })
      setIsUploading(false)
      setUploadProgress(0)
    }
  }

  return (
    <div className="space-y-4">
      {/* Opção de Tratar com IA - ANTES do upload */}
      <div className="flex items-center gap-3 rounded-lg border border-border bg-card p-4">
        <Checkbox
          id="treat-with-ai"
          checked={treatWithAI}
          onCheckedChange={setTreatWithAI}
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
                <Sparkles className="h-5 w-5 text-purple-600 dark:text-purple-400 mt-0.5 flex-shrink-0" />
                <div className="text-sm text-purple-900 dark:text-purple-100">
                  <p className="font-semibold">Tratamento com IA ativado ✓</p>
                  <p className="text-xs mt-1 text-purple-700 dark:text-purple-300">
                    As fotos serão processadas automaticamente no servidor
                  </p>
                  <p className="text-xs mt-2 font-mono bg-purple-100 dark:bg-purple-900/40 p-2 rounded">
                    Status: IA processando...
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-lg bg-blue-50 dark:bg-blue-900/20 p-4 border border-blue-200 dark:border-blue-800">
              <div className="flex items-start gap-3">
                <Upload className="h-5 w-5 text-blue-600 dark:text-blue-400 mt-0.5 flex-shrink-0" />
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
