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

interface PhotoUploadProps {
  albumId: string
  onUploadSuccess?: () => void
  onProcessWithAI?: (photoIds: string[]) => void
}

export function PhotoUpload({ albumId, onUploadSuccess, onProcessWithAI }: PhotoUploadProps) {
  const { user, isAuthenticated } = useAuth()
  const router = useRouter()
  const [isUploading, setIsUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [uploadedFiles, setUploadedFiles] = useState<string[]>([])
  const [uploadedPhotoIds, setUploadedPhotoIds] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)
  const [useAI, setUseAI] = useState(true) // Checkbox para usar AI
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Verificar autenticação antes de permitir upload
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

    const uploadPromises: Promise<void>[] = []
    const successfulUploads: string[] = []
    const photoIds: string[] = []

    for (let i = 0; i < files.length; i++) {
      const file = files[i]
      const fileIndex = i

      const uploadPromise = (async () => {
        try {
          // Simular progresso (em produção, usar upload progress real)
          setUploadProgress((fileIndex / files.length) * 100)

          const result = await uploadPhoto(albumId, file)
          successfulUploads.push(file.name)
          if (result.id) {
            photoIds.push(result.id)
          }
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
      setUploadedPhotoIds(photoIds)
      toast.success("Fotos enviadas com sucesso!", {
        description: `${successfulUploads.length} foto(s) foram enviadas.`,
      })
      setTimeout(() => {
        setIsUploading(false)
        setUploadProgress(0)
        setUploadedFiles([])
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

  const handleProcessWithAI = () => {
    if (useAI && onProcessWithAI && uploadedPhotoIds.length > 0) {
      onProcessWithAI(uploadedPhotoIds)
      // Resetar após processar
      setTimeout(() => {
        setUploadedFiles([])
        setUploadedPhotoIds([])
      }, 500)
    }
  }

  return (
    <div className="space-y-4">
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
          variant="outline"
        >
          {isUploading ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Enviando...
            </>
          ) : (
            <>
              <Upload className="mr-2 h-4 w-4" />
              Selecionar Fotos
            </>
          )}
        </Button>
        {uploadedFiles.length > 0 && !isUploading && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <CheckCircle2 className="h-4 w-4 text-green-500" />
            <span>{uploadedFiles.length} foto(s) enviada(s)</span>
          </div>
        )}
      </div>

      {isUploading && (
        <div className="space-y-2">
          <Progress value={uploadProgress} className="h-2" />
          <p className="text-xs text-muted-foreground">
            Enviando fotos... {Math.round(uploadProgress)}%
          </p>
        </div>
      )}

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {uploadedFiles.length > 0 && !isUploading && (
        <div className="rounded-md bg-green-50 dark:bg-green-900/20 p-4 space-y-4">
          <div className="flex items-center gap-2 text-sm text-green-700 dark:text-green-400">
            <CheckCircle2 className="h-4 w-4" />
            <span className="font-medium">Fotos enviadas com sucesso!</span>
          </div>

          {/* Checkbox para usar AI */}
          <div className="flex items-center gap-3 rounded-md bg-white/50 dark:bg-black/20 p-3">
            <Checkbox
              id="use-ai"
              checked={useAI}
              onCheckedChange={(checked) => setUseAI(checked as boolean)}
              disabled={user?.subscription_plan === "free"}
            />
            <Label
              htmlFor="use-ai"
              className="flex-1 cursor-pointer flex items-center gap-2"
            >
              <Sparkles className="h-4 w-4 text-purple-500" />
              <div>
                <p className="font-semibold text-sm">Tratar imagens com IA</p>
                <p className="text-xs text-muted-foreground">
                  Melhora iluminação, cores e contraste automaticamente
                </p>
              </div>
            </Label>
          </div>

          {user?.subscription_plan === "free" && (
            <Alert className="bg-yellow-50 border-yellow-200 text-yellow-800">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                Tratamento com IA não está disponível no plano Free. Faça upgrade para Pro ou Pro Plus.
              </AlertDescription>
            </Alert>
          )}

          {/* Botão de processar */}
          <div className="flex gap-2">
            {useAI && user?.subscription_plan !== "free" && (
              <Button
                onClick={handleProcessWithAI}
                className="flex-1 bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600"
              >
                <Sparkles className="mr-2 h-4 w-4" />
                Melhorar {uploadedFiles.length} Foto{uploadedFiles.length !== 1 ? "s" : ""} com IA
              </Button>
            )}
          </div>

          {/* Info */}
          <div className="text-xs text-muted-foreground space-y-1">
            <p>✓ As fotos serão processadas automaticamente com Google Gemini</p>
            <p>✓ Você pode desmarcar a opção acima para apenas importar as fotos</p>
          </div>
        </div>
      )}
    </div>
  )
}
