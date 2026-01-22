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
function mapApiPhotoToPhoto(apiPhoto: ApiPhoto, watermarkUrl?: string): Photo {
    return {
        id: apiPhoto.id,
        eventId: apiPhoto.event_id,
        thumbnailUrl: watermarkUrl || apiPhoto.watermark_path,
        price: 0, // TODO: Buscar preço do evento
        isPurchased: false,
    }
}

/**
 * Busca fotos de um evento
 */
export async function fetchPhotosByEventId(eventId: string): Promise<Photo[]> {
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

        // Usar watermark_url se disponível, senão usar placeholder
        return data.map((photo) =>
            mapApiPhotoToPhoto(photo, photo.watermark_url || undefined)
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
                // Se não conseguir parsear JSON, usar statusText
            }
            throw new Error(`Failed to upload photo: ${errorMessage}`)
        }

        return await response.json()
    } catch (error) {
        console.error("Error uploading photo:", error)
        throw error
    }
}

/**
 * Deleta uma foto
 */
export async function deletePhoto(photoId: string): Promise<void> {
    const token = getAccessToken()
    if (!token) {
        throw new Error("Usuário não autenticado")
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
            try {
                const errorData = await response.json()
                errorMessage = errorData.detail || errorData.message || errorMessage
            } catch {
                // Se não conseguir parsear JSON, usar statusText
            }
            throw new Error(`Failed to delete photo: ${errorMessage}`)
        }
    } catch (error) {
        console.error("Error deleting photo:", error)
        throw error
    }
}
