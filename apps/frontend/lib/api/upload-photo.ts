/**
 * Upload de foto para álbum (módulo isolado para evitar falha de resolução no build).
 */

import { API_BASE_URL, API_ENDPOINTS } from "./config"
import { getAccessToken } from "./auth"

export interface PhotoUploadResponse {
    id: string
    album_id: string
    watermark_url: string | null
    thumbnail_url?: string | null
    ai_processed?: boolean
    created_at: string
    processing_status?: string
}

/** Estilos de tratamento com IA: enhance (melhorar), grayscale (P&B), sepia */
export type AIUploadStyle = "enhance" | "grayscale" | "sepia"

export async function uploadPhoto(
    albumId: string,
    file: File,
    treatWithAI: boolean = false,
    aiStyle: AIUploadStyle = "enhance"
): Promise<PhotoUploadResponse> {
    const token = getAccessToken()
    if (!token) {
        throw new Error("Usuário não autenticado")
    }

    const formData = new FormData()
    formData.append("file", file)

    const url = new URL(`${API_BASE_URL}${API_ENDPOINTS.uploadPhoto(albumId)}`)
    url.searchParams.append("treat_with_ai", String(treatWithAI))
    if (treatWithAI) {
        url.searchParams.append("ai_style", aiStyle)
    }

    const response = await fetch(url.toString(), {
        method: "POST",
        headers: {
            Authorization: `Bearer ${token}`,
        },
        body: formData,
    })

    if (!response.ok) {
        let errorMessage = response.statusText
        try {
            const errorData = await response.json()
            const detail = errorData.detail ?? errorData.message
            if (typeof detail === "string") {
                errorMessage = detail
            } else if (detail) {
                errorMessage = String(detail)
            }
        } catch {
            // response não é JSON
        }
        const err = new Error(errorMessage)
        ;(err as Error & { status?: number }).status = response.status
        throw err
    }

    return response.json()
}
