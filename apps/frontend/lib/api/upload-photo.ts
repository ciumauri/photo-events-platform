/**
 * Upload de foto para evento (módulo isolado para evitar falha de resolução no build).
 */

import { API_BASE_URL, API_ENDPOINTS } from "./config"
import { getAccessToken } from "./auth"

export interface PhotoUploadResponse {
    id: string
    event_id: string
    watermark_url: string | null
    created_at: string
}

export async function uploadPhoto(eventId: string, file: File): Promise<PhotoUploadResponse> {
    const token = getAccessToken()
    if (!token) {
        throw new Error("Usuário não autenticado")
    }

    const formData = new FormData()
    formData.append("file", file)

    const response = await fetch(`${API_BASE_URL}${API_ENDPOINTS.uploadPhoto(eventId)}`, {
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
            errorMessage = errorData.detail || errorData.message || errorMessage
        } catch {
            // ignore
        }
        throw new Error(`Failed to upload photo: ${errorMessage}`)
    }

    return response.json()
}
