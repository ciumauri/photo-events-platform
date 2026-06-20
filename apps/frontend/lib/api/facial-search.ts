/**
 * API functions para busca por reconhecimento facial
 */

import { API_BASE_URL } from "./config"
import type { Photo } from "../types"
import type { ApiPhoto } from "./photos"
import { mapApiPhotoToPhoto } from "./photos"

/**
 * Classe de erro customizada para busca facial
 */
export class FacialSearchError extends Error {
    code: number
    isFacialSearchError: boolean
    userFriendlyMessage: string

    constructor(message: string, code: number = 400, userFriendlyMessage?: string) {
        super(message)
        this.name = "FacialSearchError"
        this.code = code
        this.isFacialSearchError = true
        this.userFriendlyMessage = userFriendlyMessage || message
    }
}

export interface ApiFacialSearchPhoto extends ApiPhoto {
    match_confidence?: number
    match_distance?: number
    folder_name?: string | null
}

export interface FacialSearchApiResponse {
    photos: ApiFacialSearchPhoto[]
    total_photos: number
    indexed_photos: number
    albums_searched: number
    search_root_album_id: string
}

export interface FacialSearchResult {
    photos: Photo[]
    totalPhotos: number
    indexedPhotos: number
    albumsSearched: number
    searchRootAlbumId: string
}

/**
 * Busca fotos no álbum raiz e subpastas usando reconhecimento facial
 */
export async function searchFacesInAlbum(
    albumId: string,
    file: File,
    tolerance: number = 0.55,
    pricePerPhoto?: number,
    signal?: AbortSignal
): Promise<FacialSearchResult> {
    try {
        const formData = new FormData()
        formData.append("file", file)

        const url = new URL(`${API_BASE_URL}/api/facial-search/album/${albumId}`)
        url.searchParams.append("tolerance", tolerance.toString())

        const response = await fetch(url.toString(), {
            method: "POST",
            body: formData,
            signal,
        })

        if (!response.ok) {
            let errorMessage = response.statusText
            let errorCode = response.status
            let userFriendlyMessage = "Erro ao buscar fotos. Tente novamente."

            try {
                const errorData = await response.json()
                errorMessage = errorData.detail || errorData.message || errorMessage

                const errorMessageLower = errorMessage.toLowerCase()
                if (errorMessageLower.includes("nenhuma face detectada") ||
                    errorMessageLower.includes("no face detected")) {
                    userFriendlyMessage = "Nenhuma face detectada na imagem. Por favor, envie uma foto com seu rosto visível e bem iluminado."
                } else if (errorMessageLower.includes("indexado para reconhecimento facial")) {
                    userFriendlyMessage =
                        "O álbum ainda está sendo preparado para busca facial. Aguarde alguns minutos e tente novamente."
                } else if (errorMessageLower.includes("arquivo deve ser uma imagem")) {
                    userFriendlyMessage = "O arquivo enviado não é uma imagem válida. Por favor, envie uma foto (JPG ou PNG)."
                } else {
                    userFriendlyMessage = errorMessage
                }
            } catch {
                if (errorCode === 400) {
                    userFriendlyMessage = "Erro ao processar a imagem. Verifique se o arquivo é uma foto válida."
                } else if (errorCode === 500) {
                    userFriendlyMessage = "Erro interno do servidor. Tente novamente mais tarde."
                }
            }

            throw new FacialSearchError(errorMessage, errorCode, userFriendlyMessage)
        }

        const data: FacialSearchApiResponse = await response.json()
        const price =
            typeof pricePerPhoto === "number" && Number.isFinite(pricePerPhoto)
                ? pricePerPhoto
                : 0

        const photos = data.photos.map((photo) => {
            const mapped = mapApiPhotoToPhoto(
                photo,
                photo.watermark_url || undefined,
                price
            )
            return {
                ...mapped,
                matchConfidence: photo.match_confidence,
                folderName: photo.folder_name ?? null,
            }
        })

        return {
            photos,
            totalPhotos: data.total_photos,
            indexedPhotos: data.indexed_photos,
            albumsSearched: data.albums_searched,
            searchRootAlbumId: data.search_root_album_id,
        }
    } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
            throw error
        }
        if (error instanceof FacialSearchError) {
            throw error
        }

        console.error("Error searching faces:", error)
        const errorMessage = error instanceof Error ? error.message : "Erro desconhecido"
        throw new FacialSearchError(
            errorMessage,
            500,
            "Erro de conexão. Verifique sua internet e tente novamente."
        )
    }
}

/** @deprecated Use searchFacesInAlbum instead */
export const searchFacesInEvent = searchFacesInAlbum
