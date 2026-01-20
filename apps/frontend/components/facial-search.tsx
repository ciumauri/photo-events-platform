"use client"

import React from "react"

import { useState, useRef } from "react"
import Image from "next/image"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { Camera, Upload, X, ScanFace, Loader2 } from "lucide-react"

interface FacialSearchProps {
  onSearch: (file: File) => void
  isSearching?: boolean
  searchProgress?: number
}

export function FacialSearch({ onSearch, isSearching = false, searchProgress = 0 }: FacialSearchProps) {
  const [preview, setPreview] = useState<string | null>(null)
  const [dragOver, setDragOver] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleFileSelect = (file: File) => {
    if (file && file.type.startsWith("image/")) {
      const reader = new FileReader()
      reader.onloadend = () => {
        setPreview(reader.result as string)
      }
      reader.readAsDataURL(file)
    }
  }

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

  const handleSearch = () => {
    if (fileInputRef.current?.files?.[0]) {
      onSearch(fileInputRef.current.files[0])
    }
  }

  const clearPreview = () => {
    setPreview(null)
    if (fileInputRef.current) {
      fileInputRef.current.value = ""
    }
  }

  return (
    <Card className="border-border bg-card">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ScanFace className="h-5 w-5 text-accent" />
          Busca por Reconhecimento Facial
        </CardTitle>
        <CardDescription>
          Envie uma selfie para encontrar automaticamente suas fotos neste evento
        </CardDescription>
      </CardHeader>
      <CardContent>
        {!preview ? (
          <div
            className={`relative rounded-lg border-2 border-dashed transition-colors ${
              dragOver ? "border-accent bg-accent/10" : "border-border"
            }`}
            onDragOver={(e) => {
              e.preventDefault()
              setDragOver(true)
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={handleDrop}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="user"
              className="absolute inset-0 cursor-pointer opacity-0"
              onChange={handleInputChange}
            />
            <div className="flex flex-col items-center gap-4 p-8 text-center">
              <div className="rounded-full bg-secondary p-4">
                <Camera className="h-8 w-8 text-muted-foreground" />
              </div>
              <div>
                <p className="font-medium">Arraste uma foto ou clique para selecionar</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Suporta JPG, PNG ate 10MB
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-2">
                <Button variant="outline" size="sm" type="button">
                  <Upload className="mr-2 h-4 w-4" />
                  Escolher Arquivo
                </Button>
                <Button variant="outline" size="sm" type="button">
                  <Camera className="mr-2 h-4 w-4" />
                  Tirar Selfie
                </Button>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="relative mx-auto aspect-square w-48 overflow-hidden rounded-lg">
              <Image src={preview || "/placeholder.svg"} alt="Preview" fill className="object-cover" sizes="192px" />
              {!isSearching && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="absolute right-1 top-1 h-6 w-6 bg-background/80 hover:bg-background"
                  onClick={clearPreview}
                >
                  <X className="h-4 w-4" />
                </Button>
              )}
            </div>

            {isSearching ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Buscando suas fotos...</span>
                  <span className="font-medium">{searchProgress}%</span>
                </div>
                <Progress value={searchProgress} className="h-2" />
              </div>
            ) : (
              <div className="flex justify-center gap-2">
                <Button variant="outline" onClick={clearPreview}>
                  Trocar Foto
                </Button>
                <Button onClick={handleSearch}>
                  <ScanFace className="mr-2 h-4 w-4" />
                  Buscar Minhas Fotos
                </Button>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
