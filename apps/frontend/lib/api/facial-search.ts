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

/**
 * Busca fotos em um álbum usando reconhecimento facial
 */
export async function searchFacesInAlbum(
    albumId: string,
    file: File,
    tolerance: number = 0.6,
    signal?: AbortSignal
): Promise<Photo[]> {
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

                // Mensagens amigáveis baseadas no tipo de erro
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
                // Se não conseguir parsear JSON, usar statusText
                if (errorCode === 400) {
                    userFriendlyMessage = "Erro ao processar a imagem. Verifique se o arquivo é uma foto válida."
                } else if (errorCode === 500) {
                    userFriendlyMessage = "Erro interno do servidor. Tente novamente mais tarde."
                }
            }

            // Lançar erro customizado
            throw new FacialSearchError(errorMessage, errorCode, userFriendlyMessage)
        }

        const data: ApiPhoto[] = await response.json()

        // Converter para o formato do frontend
        // Usar preço do álbum (precisaremos passar isso como parâmetro depois)
        return data.map((photo) =>
            mapApiPhotoToPhoto(photo, photo.watermark_url || undefined, 0)
        )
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

// Alias para compatibilidade (deprecated)
/** @deprecated Use searchFacesInAlbum instead */
export const searchFacesInEvent = searchFacesInAlbum
