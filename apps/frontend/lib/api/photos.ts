/**
 * API functions para fotos
 */

import { API_BASE_URL, API_ENDPOINTS } from "./config"
import { getAccessToken } from "./auth"
import type { Photo } from "../types"

export interface ApiPhoto {
    id: string
    event_id: string
    original_path: string
    watermark_path: string
    watermark_url: string | null
    thumbnail_url: string | null  // URL sem marca d'água para miniaturas
    created_at: string
}

export interface PhotoUploadResponse {
    id: string
    event_id: string
    watermark_url: string | null
    created_at: string
}

/**
 * Converte foto da API para o tipo do frontend
 */
export function mapApiPhotoToPhoto(apiPhoto: ApiPhoto, watermarkUrl?: string, pricePerPhoto: number = 0): Photo {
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

    return {
        id: apiPhoto.id,
        eventId: apiPhoto.event_id,
        thumbnailUrl,
        originalUrl,
        price: pricePerPhoto,
        isPurchased: false,
    }
}

/**
 * Busca fotos de um evento
 */
export async function fetchPhotosByEventId(eventId: string, pricePerPhoto: number = 0): Promise<Photo[]> {
    try {
        const response = await fetch(`${API_BASE_URL}${API_ENDPOINTS.photosByEvent(eventId)}`, {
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
        // Usar preço do evento para cada foto
        return data.map((photo) =>
            mapApiPhotoToPhoto(photo, photo.watermark_url || undefined, pricePerPhoto)
        )
    } catch (error) {
        console.error("Error fetching photos:", error)
        throw error
    }
}

/**
 * Faz upload de uma foto para um evento
 */
export async function uploadPhoto(eventId: string, file: File): Promise<PhotoUploadResponse> {
    const token = getAccessToken()
    if (!token) {
        throw new Error("Usuário não autenticado")
    }

    try {
        const formData = new FormData()
        formData.append("file", file)

        // O timeout do servidor está configurado para 5 minutos
        // Não precisamos de AbortController aqui, o servidor gerencia o timeout
        const response = await fetch(`${API_BASE_URL}${API_ENDPOINTS.uploadPhoto(eventId)}`, {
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
 * - O evento permite download gratuito, OU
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
            redirect: "manual", // Não seguir redirect automaticamente
        })

        // Se for redirect (302), pegar a URL do Location header
        if (response.status === 302 || response.status === 0) {
            const location = response.headers.get("Location")
            if (location) {
                // Abrir a URL de download em nova aba
                window.open(location, "_blank")
                return
            }
        }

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

        // Se não for redirect, tentar baixar o arquivo
        const blob = await response.blob()
        const url = window.URL.createObjectURL(blob)
        const a = document.createElement("a")
        a.href = url
        a.download = `photo-${photoId}.jpg`
        document.body.appendChild(a)
        a.click()
        window.URL.revokeObjectURL(url)
        document.body.removeChild(a)
    } catch (error) {
        console.error("Error downloading photo:", error)
        throw error
    }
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
