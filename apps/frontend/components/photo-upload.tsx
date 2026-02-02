"use client"

import { useState, useRef } from "react"
import { useRouter } from "next/navigation"
import { toast } from "@/lib/utils/toast"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { Upload, X, CheckCircle2, AlertCircle, Loader2, Sparkles } from "lucide-react"
import { uploadPhoto } from "../lib/api/upload-photo"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { useAuth } from "@/lib/contexts/auth-context"

interface PhotoUploadProps {
  albumId: string
  onUploadSuccess?: () => void
  onNanoBanana?: () => void
}

export function PhotoUpload({ albumId, onUploadSuccess, onNanoBanana }: PhotoUploadProps) {
  const { user, isAuthenticated } = useAuth()
  const router = useRouter()
  const [isUploading, setIsUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [uploadedFiles, setUploadedFiles] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)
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

    for (let i = 0; i < files.length; i++) {
      const file = files[i]
      const fileIndex = i

      const uploadPromise = (async () => {
        try {
          // Simular progresso (em produção, usar upload progress real)
          setUploadProgress((fileIndex / files.length) * 100)

          await uploadPhoto(albumId, file)
          successfulUploads.push(file.name)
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
        <div className="rounded-md bg-green-50 dark:bg-green-900/20 p-3 space-y-3">
          <div className="flex items-center gap-2 text-sm text-green-700 dark:text-green-400">
            <CheckCircle2 className="h-4 w-4" />
            <span>Fotos enviadas com sucesso!</span>
          </div>
          
          {/* Botão Nano Banana após upload bem-sucedido */}
          <Button
            onClick={onNanoBanana}
            className="w-full bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600"
          >
            <Sparkles className="mr-2 h-4 w-4" />
            Melhorar Fotos com IA Agora
          </Button>
          <p className="text-xs text-muted-foreground">
            💡 Dica: Use Nano Banana para melhorar qualidade, iluminação e cores das suas fotos antes de disponibilizá-las
          </p>
        </div>
      )}
    </div>
  )
}
