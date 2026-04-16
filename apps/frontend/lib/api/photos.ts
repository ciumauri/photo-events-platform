/**
 * API functions para fotos
 */

import { API_BASE_URL, API_ENDPOINTS } from "./config"
import { getAccessToken } from "./auth"
import type { Photo, Album } from "../types"
import type { ApiAlbum } from "./albums"
import { mapApiAlbumToAlbum } from "./albums"

export interface ApiPhoto {
    id: string
    album_id: string
    original_path: string
    watermark_path: string
    watermark_url: string | null
    thumbnail_url: string | null  // URL sem marca d'água para miniaturas
    ai_processed?: boolean  // Se foi processada com IA
    created_at: string
    processing_status?: string
}

export interface PhotoUploadResponse {
    id: string
    album_id: string
    watermark_url: string | null
    created_at: string
}

/**
 * Converte foto da API para o tipo do frontend
 */
export function mapApiPhotoToPhoto(apiPhoto: ApiPhoto, watermarkUrl?: string, pricePerPhoto?: number): Photo {
    // Garantir que sempre temos uma URL válida para thumbnail
    // Se thumbnail_url for null/undefined, usar watermark_url como fallback
    let thumbnailUrl = apiPhoto.thumbnail_url ?? watermarkUrl ?? apiPhoto.watermark_url ?? "/placeholder.svg"

    // Validar se a URL é válida (não pode ser um caminho S3)
    if (thumbnailUrl && (thumbnailUrl.startsWith("s3://") || !thumbnailUrl.startsWith("http"))) {
        // Se for caminho S3 ou não for URL válida, usar watermark_url ou placeholder
        thumbnailUrl = watermarkUrl ?? apiPhoto.watermark_url ?? "/placeholder.svg"
    }

    // Para visualização ampliada, usar watermark_url
    let originalUrl = watermarkUrl ?? apiPhoto.watermark_url ?? undefined

    // Validar originalUrl também
    if (originalUrl && (originalUrl.startsWith("s3://") || !originalUrl.startsWith("http"))) {
        originalUrl = undefined
    }

    const resolvedPrice =
        typeof pricePerPhoto === "number" && Number.isFinite(pricePerPhoto) ? pricePerPhoto : 0

    return {
        id: apiPhoto.id,
        albumId: apiPhoto.album_id,
        thumbnailUrl,
        originalUrl,
        price: resolvedPrice,
        isPurchased: false,
        ai_processed: apiPhoto.ai_processed,
        processingStatus: apiPhoto.processing_status,
    }
}

/**
 * Busca os bytes da foto original (sem marca d'água) para o editor de imagem.
 * Usa o backend como proxy para evitar CORS ao acessar o storage (S3/Tebi).
 * Apenas fotógrafo dono do álbum pode chamar (validado no backend).
 */
export async function fetchPhotoOriginalImage(photoId: string): Promise<Blob> {
    const token = getAccessToken()
    if (!token) {
        throw new Error("Não autenticado")
    }
    const response = await fetch(`${API_BASE_URL}/api/photos/${photoId}/image`, {
        method: "GET",
        headers: {
            Authorization: `Bearer ${token}`,
        },
    })
    if (!response.ok) {
        const text = await response.text()
        let detail = response.statusText
        try {
            const data = JSON.parse(text)
            detail = data.detail || detail
        } catch {
            if (text) detail = text
        }
        throw new Error(detail)
    }
    return response.blob()
}

/**
 * Busca fotos de um álbum
 */
export async function fetchPhotosByAlbumId(albumId: string, pricePerPhoto?: number): Promise<Photo[]> {
    try {
        const response = await fetch(`${API_BASE_URL}${API_ENDPOINTS.photosByAlbum(albumId)}`, {
            method: "GET",
            headers: {
                "Content-Type": "application/json",
            },
            cache: "no-store",
        })

        if (!response.ok) {
            throw new Error(`Failed to fetch photos: ${response.statusText}`)
        }

        const data: ApiPhoto[] = await response.json()

        // Usar thumbnail_url (sem marca d'água) para miniaturas, watermark_url para modal
        // Usar preço do álbum para cada foto
        return data.map((photo) =>
            mapApiPhotoToPhoto(photo, photo.watermark_url || undefined, pricePerPhoto)
        )
    } catch (error) {
        console.error("Error fetching photos:", error)
        throw error
    }
}

/**
 * Faz upload de uma foto para um álbum
 */
export async function uploadPhoto(albumId: string, file: File): Promise<PhotoUploadResponse> {
    const token = getAccessToken()
    if (!token) {
        throw new Error("Usuário não autenticado")
    }

    try {
        const formData = new FormData()
        formData.append("file", file)

        // O timeout do servidor está configurado para 5 minutos
        // Não precisamos de AbortController aqui, o servidor gerencia o timeout
        const response = await fetch(`${API_BASE_URL}${API_ENDPOINTS.uploadPhoto(albumId)}`, {
            method: "POST",
            headers: {
                Authorization: `Bearer ${token}`,
            },
            body: formData,
            // Não definir signal aqui - deixar o servidor gerenciar o timeout
        })

        if (!response.ok) {
            let errorMessage = response.statusText
            try {
                const errorData = await response.json()
                errorMessage = errorData.detail || errorData.message || errorMessage
            } catch {
                // Se não conseguir parsear JSON, usar statusText
            }
            throw new Error(`Failed to upload photo: ${errorMessage}`)
        }

        return await response.json()
    } catch (error) {
        // Não logar erros esperados (como timeout)
        const isExpectedError = error instanceof Error &&
            (error.message.includes("demorou muito tempo") ||
                error.message.includes("cancelado"))

        if (!isExpectedError) {
            console.error("Error uploading photo:", error)
        }
        throw error
    }
}

/**
 * Faz download de uma foto (original sem watermark)
 * Permite download se:
 * - O álbum permite download gratuito, OU
 * - O preço por foto é 0.00, OU
 * - O usuário comprou a foto
 */
export async function downloadPhoto(photoId: string): Promise<void> {
    const token = getAccessToken()

    try {
        const response = await fetch(`${API_BASE_URL}${API_ENDPOINTS.photoDownload(photoId)}`, {
            method: "GET",
            headers: token ? {
                Authorization: `Bearer ${token}`,
            } : {},
        })

        if (!response.ok) {
            let errorMessage = response.statusText
            try {
                const errorData = await response.json()
                errorMessage = errorData.detail || errorData.message || errorMessage
            } catch {
                // Se não conseguir parsear JSON, usar statusText
            }
            throw new Error(errorMessage)
        }

        const data = await response.json() as { download_url: string }
        const downloadUrl = data?.download_url
        if (!downloadUrl) {
            throw new Error("URL de download não retornada pelo servidor")
        }

        // Tentar forçar download (fetch + blob + <a download>) — funciona melhor em mobile
        try {
            const imageResponse = await fetch(downloadUrl, { mode: "cors" })
            if (!imageResponse.ok) throw new Error("Falha ao baixar imagem")
            const blob = await imageResponse.blob()
            const blobUrl = window.URL.createObjectURL(blob)
            const a = document.createElement("a")
            a.href = blobUrl
            a.download = `foto-${photoId}.jpg`
            a.style.display = "none"
            document.body.appendChild(a)
            a.click()
            document.body.removeChild(a)
            window.URL.revokeObjectURL(blobUrl)
        } catch {
            // Fallback: abrir em nova aba (ex.: CORS bloqueia fetch em alguns storages)
            window.open(downloadUrl, "_blank")
        }
    } catch (error) {
        console.error("Error downloading photo:", error)
        throw error
    }
}

/**
 * Descarrega várias fotos num único ZIP (POST /api/photos/download-zip).
 * Um só ficheiro evita o browser a bloquear vários downloads programáticos.
 */
export interface ShareDownloadLinkResult {
  token: string
  expires_at: string
}

/**
 * Gera JWT para terceiros descarregarem ZIP sem login (válido algumas horas).
 * Requer sessão; o servidor valida que o utilizador pode descarregar cada foto.
 */
export async function createShareDownloadLink(
  photoIds: string[],
  ttlHours?: number,
): Promise<ShareDownloadLinkResult> {
  const token = getAccessToken()
  if (!token) {
    throw new Error("É preciso iniciar sessão para gerar um link de partilha.")
  }
  const ids = [...new Set(photoIds.map((id) => id.trim()).filter(Boolean))]
  if (ids.length === 0) {
    throw new Error("Nenhuma foto selecionada")
  }

  const body: { photo_ids: string[]; ttl_hours?: number } = { photo_ids: ids }
  if (ttlHours != null && Number.isFinite(ttlHours)) {
    body.ttl_hours = ttlHours
  }

  const response = await fetch(`${API_BASE_URL}${API_ENDPOINTS.photosShareDownloadLink}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  })

  if (!response.ok) {
    let errorMessage = response.statusText
    try {
      const errorData = (await response.json()) as { detail?: string }
      if (errorData.detail) errorMessage = errorData.detail
    } catch {
      /* ignore */
    }
    throw new Error(errorMessage)
  }

  return (await response.json()) as ShareDownloadLinkResult
}

/**
 * Descarrega ZIP usando token de partilha (GET sem Authorization).
 */
export async function downloadSharedPhotosZip(shareToken: string): Promise<void> {
  const t = shareToken.trim()
  if (!t) {
    throw new Error("Token em falta")
  }
  const q = encodeURIComponent(t)
  const response = await fetch(
    `${API_BASE_URL}${API_ENDPOINTS.photosShareDownload}?token=${q}`,
    { method: "GET" },
  )

  if (!response.ok) {
    let errorMessage = response.statusText
    try {
      const errorData = (await response.json()) as { detail?: string }
      if (errorData.detail) errorMessage = errorData.detail
    } catch {
      /* ignore */
    }
    throw new Error(errorMessage)
  }

  const blob = await response.blob()
  const blobUrl = window.URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = blobUrl
  a.download = `registraae-fotos-partilha-${Date.now()}.zip`
  a.style.display = "none"
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  window.URL.revokeObjectURL(blobUrl)
}

export async function downloadPhotosAsZip(photoIds: string[]): Promise<void> {
  const token = getAccessToken()
  const ids = [...new Set(photoIds.map((id) => id.trim()).filter(Boolean))]
  if (ids.length === 0) {
    throw new Error("Nenhuma foto selecionada")
  }

  const response = await fetch(`${API_BASE_URL}${API_ENDPOINTS.photosDownloadZip}`, {
    method: "POST",
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ photo_ids: ids }),
  })

  if (!response.ok) {
    let errorMessage = response.statusText
    try {
      const errorData = (await response.json()) as { detail?: string }
      if (errorData.detail) errorMessage = errorData.detail
    } catch {
      /* ignore */
    }
    throw new Error(errorMessage)
  }

  const blob = await response.blob()
  const blobUrl = window.URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = blobUrl
  a.download = `registraae-fotos-${Date.now()}.zip`
  a.style.display = "none"
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  window.URL.revokeObjectURL(blobUrl)
}

export interface PurchasedPhotoRow {
    photo: ApiPhoto
    album: ApiAlbum
}

/**
 * Lista fotos compradas pelo utilizador (GET /api/photos/purchased).
 */
export async function fetchPurchasedPhotos(): Promise<{ photo: Photo; album: Album }[]> {
    const token = getAccessToken()
    if (!token) {
        throw new Error("Usuário não autenticado. Por favor, faça login novamente.")
    }

    const response = await fetch(`${API_BASE_URL}${API_ENDPOINTS.photosPurchased}`, {
        method: "GET",
        headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
        },
        cache: "no-store",
    })

    if (!response.ok) {
        let detail = response.statusText
        try {
            const err = (await response.json()) as { detail?: string }
            if (err.detail) detail = err.detail
        } catch {
            /* ignore */
        }
        throw new Error(detail)
    }

    const rows = (await response.json()) as PurchasedPhotoRow[]
    if (!Array.isArray(rows)) {
        return []
    }

    return rows.map((row) => {
        const album = mapApiAlbumToAlbum(row.album)
        const price = row.album.price_per_photo ? parseFloat(String(row.album.price_per_photo)) : 0
        const photo = mapApiPhotoToPhoto(
            row.photo,
            row.photo.watermark_url ?? undefined,
            price,
        )
        return {
            photo: { ...photo, isPurchased: true },
            album,
        }
    })
}

/**
 * Deleta uma foto
 */
export async function deletePhoto(photoId: string): Promise<void> {
    const token = getAccessToken()
    if (!token) {
        throw new Error("Usuário não autenticado. Por favor, faça login novamente.")
    }

    try {
        const response = await fetch(`${API_BASE_URL}${API_ENDPOINTS.photo(photoId)}`, {
            method: "DELETE",
            headers: {
                Authorization: `Bearer ${token}`,
            },
        })

        if (!response.ok) {
            let errorMessage = response.statusText
            let userFriendlyMessage = "Erro ao deletar foto. Tente novamente."
            const statusCode = response.status

            try {
                const errorData = await response.json()
                errorMessage = errorData.detail || errorData.message || errorMessage

                // Mensagens amigáveis baseadas no tipo de erro
                const errorMessageLower = errorMessage.toLowerCase()
                if (errorMessageLower.includes("token") &&
                    (errorMessageLower.includes("inválido") ||
                        errorMessageLower.includes("expirado") ||
                        errorMessageLower.includes("invalid") ||
                        errorMessageLower.includes("expired"))) {
                    userFriendlyMessage = "Sua sessão expirou. Por favor, faça login novamente."
                } else if (statusCode === 401 || statusCode === 403) {
                    userFriendlyMessage = "Você não tem permissão para deletar esta foto."
                } else if (statusCode === 404) {
                    // Foto já deletada - não é um erro crítico, apenas retornar silenciosamente
                    return
                } else if (statusCode === 500) {
                    userFriendlyMessage = "Erro interno do servidor. Tente novamente mais tarde."
                } else {
                    userFriendlyMessage = errorMessage
                }
            } catch {
                // Se não conseguir parsear JSON, usar mensagens baseadas no status code
                if (statusCode === 401 || statusCode === 403) {
                    userFriendlyMessage = "Você não tem permissão para deletar esta foto."
                } else if (statusCode === 404) {
                    // Foto já deletada - não é um erro crítico, apenas retornar silenciosamente
                    return
                } else if (statusCode === 500) {
                    userFriendlyMessage = "Erro interno do servidor. Tente novamente mais tarde."
                }
            }

            // Se chegou aqui e não retornou, é um erro real
            // Criar erro com mensagem amigável
            const error = new Error(userFriendlyMessage) as Error & {
                originalMessage?: string
                statusCode?: number
            }
            error.originalMessage = errorMessage
            error.statusCode = statusCode

            throw error
        }
    } catch (error) {
        // Se já for um Error com mensagem amigável, apenas relançar
        if (error instanceof Error) {
            throw error
        }

        // Para outros tipos de erro, criar um erro genérico
        throw new Error("Erro de conexão. Verifique sua internet e tente novamente.")
    }
}
