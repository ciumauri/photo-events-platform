"use client"

import React from "react"

import { useState, useRef, useEffect } from "react"
import Image from "next/image"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { VisuallyHidden } from "@radix-ui/react-visually-hidden"
import { Camera, X, ScanFace, Loader2 } from "lucide-react"

interface FacialSearchProps {
  onSearch: (file: File) => void
  isSearching?: boolean
  isOpen?: boolean
  onOpenChange?: (open: boolean) => void
  /** Chamado ao fechar o diálogo ou em "Cancelar" durante a busca (ex.: abortar o fetch). */
  onCancelSearch?: () => void
}

export function FacialSearch({
  onSearch,
  isSearching = false,
  isOpen = false,
  onOpenChange,
  onCancelSearch,
}: FacialSearchProps) {
  const [preview, setPreview] = useState<string | null>(null)
  const [dragOver, setDragOver] = useState(false)
  const [isCameraOpen, setIsCameraOpen] = useState(false)
  const [isCameraReady, setIsCameraReady] = useState(false)
  const [cameraError, setCameraError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const cameraInputRef = useRef<HTMLInputElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const streamRef = useRef<MediaStream | null>(null)

  const handleFileSelect = (file: File) => {
    if (file && file.type.startsWith("image/")) {
      const reader = new FileReader()
      reader.onloadend = () => {
        setPreview(reader.result as string)
      }
      reader.readAsDataURL(file)
    }
  }

  const startCamera = async () => {
    try {
      setCameraError(null)
      setIsCameraReady(false)
      setIsCameraOpen(true) // Definir antes para mostrar a UI da câmera
      
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { 
          facingMode: "user", // Câmera frontal
          width: { ideal: 1280 },
          height: { ideal: 720 }
        },
        audio: false,
      })
      
      streamRef.current = stream
      
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        // Aguardar o vídeo estar pronto antes de continuar
        await new Promise<void>((resolve) => {
          if (videoRef.current) {
            const video = videoRef.current
            const onLoadedMetadata = () => {
              video.play()
                .then(() => {
                  setIsCameraReady(true)
                  resolve()
                })
                .catch((err) => {
                  console.error("Erro ao reproduzir vídeo:", err)
                  setCameraError("Erro ao iniciar a câmera. Tente novamente.")
                  setIsCameraOpen(false)
                  resolve()
                })
            }
            video.onloadedmetadata = onLoadedMetadata
            // Se o metadata já estiver carregado, chamar imediatamente
            if (video.readyState >= 2) {
              onLoadedMetadata()
            }
          } else {
            resolve()
          }
        })
      }
    } catch (error) {
      console.error("Erro ao acessar câmera:", error)
      setIsCameraOpen(false) // Fechar se houver erro
      setIsCameraReady(false)
      setCameraError(
        error instanceof Error && error.name === "NotAllowedError"
          ? "Permissão de câmera negada. Por favor, permita o acesso à câmera nas configurações do navegador."
          : error instanceof Error && error.name === "NotFoundError"
          ? "Nenhuma câmera encontrada. Verifique se seu dispositivo tem câmera conectada."
          : "Não foi possível acessar a câmera. Verifique se seu dispositivo tem câmera e se você concedeu as permissões necessárias."
      )
    }
  }

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop())
      streamRef.current = null
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null
    }
    setIsCameraOpen(false)
    setIsCameraReady(false)
    setCameraError(null)
  }

  const capturePhoto = () => {
    if (videoRef.current && canvasRef.current) {
      const video = videoRef.current
      const canvas = canvasRef.current
      const context = canvas.getContext("2d")

      if (context && video.videoWidth > 0 && video.videoHeight > 0) {
        canvas.width = video.videoWidth
        canvas.height = video.videoHeight
        
        // Espelhar a imagem para corresponder ao preview do vídeo
        context.translate(canvas.width, 0)
        context.scale(-1, 1)
        context.drawImage(video, 0, 0)

        // Converter canvas para blob e depois para File
        canvas.toBlob(
          (blob) => {
            if (blob) {
              const file = new File([blob], "selfie.jpg", { type: "image/jpeg" })
              handleFileSelect(file)
              stopCamera()
            }
          },
          "image/jpeg",
          0.95
        )
      } else {
        setCameraError("Aguardando câmera estar pronta...")
        setTimeout(() => {
          if (videoRef.current && videoRef.current.videoWidth > 0) {
            capturePhoto()
          }
        }, 500)
      }
    }
  }

  // Garantir que o vídeo seja reproduzido quando o stream estiver disponível
  useEffect(() => {
    if (isCameraOpen && videoRef.current && streamRef.current) {
      const video = videoRef.current
      if (video.srcObject !== streamRef.current) {
        video.srcObject = streamRef.current
      }
      
      // Se o vídeo já tem metadata carregado, reproduzir imediatamente
      if (video.readyState >= 2 && !isCameraReady) {
        video.play()
          .then(() => setIsCameraReady(true))
          .catch((error) => {
            console.error("Erro ao reproduzir vídeo:", error)
            setCameraError("Erro ao iniciar a câmera. Tente novamente.")
          })
      } else if (!isCameraReady) {
        // Aguardar metadata se ainda não estiver pronto
        const onLoadedMetadata = () => {
          video.play()
            .then(() => setIsCameraReady(true))
            .catch((error) => {
              console.error("Erro ao reproduzir vídeo:", error)
              setCameraError("Erro ao iniciar a câmera. Tente novamente.")
            })
        }
        video.onloadedmetadata = onLoadedMetadata
      }
    }
  }, [isCameraOpen, isCameraReady])

  // Limpar stream quando componente desmontar
  useEffect(() => {
    return () => {
      stopCamera()
    }
  }, [])

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setDragOver(false)
    const file = e.dataTransfer.files[0]
    handleFileSelect(file)
  }

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      handleFileSelect(file)
    }
  }

  const isTouchDevice = () => {
    if (typeof navigator === "undefined") return false
    const ua = navigator.userAgent || ""
    if (/iP(?:hone|ad|od)/.test(ua)) return true
    if (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1) return true
    return /Android/i.test(ua)
  }

  const handleFileButtonClick = () => {
    fileInputRef.current?.click()
  }

  const handleTakePhotoClick = () => {
    if (isTouchDevice()) {
      cameraInputRef.current?.click()
      return
    }
    startCamera()
  }

  const handleSearch = () => {
    if (preview) {
      // Converter preview (data URL) para File
      fetch(preview)
        .then((res) => res.blob())
        .then((blob) => {
          const file = new File([blob], "selfie.jpg", { type: "image/jpeg" })
          onSearch(file)
        })
        .catch((error) => {
          console.error("Erro ao converter preview para arquivo:", error)
          // Fallback: tentar usar o arquivo do input
          if (fileInputRef.current?.files?.[0]) {
            onSearch(fileInputRef.current.files[0])
          }
        })
    } else if (fileInputRef.current?.files?.[0]) {
      onSearch(fileInputRef.current.files[0])
    }
  }

  const clearPreview = () => {
    setPreview(null)
    if (fileInputRef.current) {
      fileInputRef.current.value = ""
    }
    if (cameraInputRef.current) {
      cameraInputRef.current.value = ""
    }
    stopCamera()
  }

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open && isSearching) {
          onCancelSearch?.()
        }
        onOpenChange?.(open)
      }}
    >
      <DialogContent className="max-w-sm sm:max-w-md w-[calc(100vw-1.5rem)] sm:w-full border-border bg-white dark:bg-card p-3 sm:p-5 md:p-6 max-h-[80vh] overflow-y-auto">
        <VisuallyHidden>
          <DialogTitle>Reconhecimento Facial</DialogTitle>
        </VisuallyHidden>
        
        <div className="space-y-3 sm:space-y-5 md:space-y-6">
          {/* Header */}
          <div className="text-center">
            <div className="mx-auto mb-2 sm:mb-4 flex h-9 w-9 sm:h-14 sm:w-14 md:h-16 md:w-16 items-center justify-center rounded-full bg-brand/10">
              <ScanFace className="h-4.5 w-4.5 sm:h-7 sm:w-7 md:h-8 md:w-8 text-brand" />
            </div>
            <h2 className="text-base sm:text-xl md:text-2xl font-semibold">
              {isSearching && preview && !isCameraOpen
                ? "Buscando suas fotos"
                : "Reconhecimento Facial"}
            </h2>
            {isCameraOpen ? (
              <p className="mt-1 text-[11px] sm:text-sm text-muted-foreground">
                Centralize o rosto e toque em “Capturar Foto”.
              </p>
            ) : isSearching && preview ? (
              <p className="mt-1 text-xs text-muted-foreground">
                Comparando seu rosto com as fotos deste álbum.
              </p>
            ) : (
              <>
                <p className="mt-1 text-xs sm:text-base text-muted-foreground">
                  Tire uma selfie ou envie uma foto do seu rosto.
                </p>
                <p className="mt-1 text-[11px] sm:text-sm text-muted-foreground">
                  Sua foto não será salva! Ela será usada apenas para encontrar suas fotos.
                </p>
              </>
            )}
          </div>

          {/* Content */}
          <div className="space-y-4">
            {!preview && !isCameraOpen ? (
              <>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleInputChange}
                />
                <input
                  ref={cameraInputRef}
                  type="file"
                  accept="image/*"
                  capture="user"
                  className="hidden"
                  onChange={handleInputChange}
                />
                <div className="flex flex-col sm:flex-row gap-2 sm:gap-3 w-full">
                  <Button
                    variant="outline"
                    size="lg"
                    className="w-full sm:flex-1 bg-muted/50 hover:bg-muted text-sm sm:text-base h-11 sm:h-12"
                    onClick={handleFileButtonClick}
                  >
                    Carregar foto
                  </Button>
                  <Button
                    variant="default"
                    size="lg"
                    className="w-full sm:flex-1 bg-brand hover:bg-brand/90 text-white text-sm sm:text-base h-11 sm:h-12"
                    onClick={handleTakePhotoClick}
                  >
                    Tirar foto
                  </Button>
                </div>
                {cameraError && (
                  <p className="text-center text-sm text-destructive">{cameraError}</p>
                )}
                <p className="text-center text-xs sm:text-sm text-muted-foreground">
                  Você pode tirar uma foto agora ou escolher uma da sua galeria. Dica: evite óculos escuros e mantenha o ambiente iluminado.
                </p>
              </>
            ) : isCameraOpen ? (
              <div className="space-y-2">
                {/* Usa altura por viewport para não cortar em notebooks/zoom 100% */}
                <div className="relative mx-auto h-[32vh] w-full max-w-[300px] overflow-hidden rounded-lg bg-black">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="h-full w-full object-cover"
                    style={{ transform: "scaleX(-1)" }}
                  />
                  <canvas ref={canvasRef} className="hidden" />
                  {!isCameraReady && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/50">
                      <div className="text-center text-white">
                        <Loader2 className="mx-auto mb-2 h-8 w-8 animate-spin" />
                        <p>Abrindo câmera...</p>
                      </div>
                    </div>
                  )}
                </div>
                <div className="flex justify-center gap-2">
                  <Button variant="outline" onClick={stopCamera}>
                    <X className="mr-2 h-4 w-4" />
                    Cancelar
                  </Button>
                  <Button onClick={capturePhoto} disabled={!isCameraReady}>
                    <Camera className="mr-2 h-4 w-4" />
                    Capturar Foto
                  </Button>
                </div>
                {cameraError && (
                  <p className="text-center text-sm text-destructive">{cameraError}</p>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                <div
                  className="relative mx-auto aspect-square w-52 max-w-full overflow-hidden rounded-xl border border-border/80 shadow-sm"
                  role={isSearching ? "status" : undefined}
                  aria-live={isSearching ? "polite" : undefined}
                  aria-busy={isSearching ? true : undefined}
                >
                  <Image
                    src={preview || "/placeholder.svg"}
                    alt=""
                    fill
                    className={`object-cover transition-[filter,opacity] duration-300 ${isSearching ? "scale-105 blur-[2px] opacity-60" : ""}`}
                    sizes="208px"
                  />
                  {isSearching ? (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-linear-to-t from-background/95 via-background/80 to-background/60 px-4">
                      <div className="relative">
                        <div className="absolute inset-0 animate-ping rounded-full bg-brand/20" aria-hidden />
                        <div className="relative flex h-14 w-14 items-center justify-center rounded-full bg-background shadow-md ring-2 ring-brand/30">
                          <Loader2 className="h-7 w-7 animate-spin text-brand" aria-hidden />
                        </div>
                      </div>
                      <p className="text-center text-sm font-medium text-foreground">
                        Um instante…
                      </p>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="text-muted-foreground hover:text-foreground"
                        onClick={() => onCancelSearch?.()}
                      >
                        Cancelar
                      </Button>
                    </div>
                  ) : (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="absolute right-1 top-1 h-7 w-7 rounded-full bg-background/90 shadow-sm hover:bg-background"
                      onClick={clearPreview}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  )}
                </div>

                {!isSearching ? (
                  <div className="flex justify-center gap-2">
                    <Button variant="outline" onClick={clearPreview}>
                      Trocar Foto
                    </Button>
                    <Button onClick={handleSearch} className="bg-brand text-white hover:bg-brand/90">
                      <ScanFace className="mr-2 h-4 w-4" />
                      Encontrar
                    </Button>
                  </div>
                ) : null}
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
