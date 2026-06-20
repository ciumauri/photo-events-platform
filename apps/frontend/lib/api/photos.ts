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

export interface ApiPhotoListResponse {
    items: ApiPhoto[]
    total: number
    page: number
    page_size: number
    has_more: boolean
}

export interface PaginatedAlbumPhotos {
    items: Photo[]
    total: number
    page: number
    pageSize: number
    hasMore: boolean
}

export const DEFAULT_ALBUM_PHOTOS_PAGE_SIZE = 35
export const MAX_ALBUM_PHOTOS_PAGE_SIZE = 100

/** iPhone / iPad / iPod e iPadOS com Safari “desktop”. */
function isAppleTouchDevice(): boolean {
    if (typeof navigator === "undefined") return false
    const ua = navigator.userAgent || ""
    if (/iP(?:hone|ad|od)/.test(ua)) return true
    if (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1) return true
    return false
}

/** Telemóvel / tablet onde convém “Guardar imagem” ou partilha nativa em vez de só ZIP. */
function isTouchGalleryDevice(): boolean {
    if (typeof navigator === "undefined") return false
    if (isAppleTouchDevice()) return true
    return /Android/i.test(navigator.userAgent || "")
}

/**
 * Safari iOS: após vários `await`, o gesto do utilizador deixa de contar — `<a download>` com blob
 * ou URL cross-origin falha. URL pré-assinada com `Content-Disposition: attachment` + nova aba
 * ou iframe costuma disparar a gravação nos Ficheiros / Fotos.
 */
function triggerIosFriendlyPresignedDownload(url: string): void {
    const tab = window.open(url, "_blank", "noopener,noreferrer")
    if (tab) return

    const iframe = document.createElement("iframe")
    iframe.setAttribute("aria-hidden", "true")
    Object.assign(iframe.style, {
        position: "fixed",
        width: "1px",
        height: "1px",
        opacity: "0",
        border: "0",
        pointerEvents: "none",
        top: "0",
        left: "0",
    })
    iframe.src = url
    document.body.appendChild(iframe)
    window.setTimeout(() => {
        try {
            iframe.remove()
        } catch {
            try {
                document.body.removeChild(iframe)
            } catch {
                /* ignore */
            }
        }
    }, 600_000)
}

/** Descarga de blob (imagem ou ZIP): em telemóvel a partilha nativa costuma levar à Galeria / Ficheiros. */
async function triggerBlobDownload(blob: Blob, filename: string): Promise<void> {
    const touch = isTouchGalleryDevice()

    if (touch && typeof navigator !== "undefined" && "share" in navigator && "canShare" in navigator) {
        try {
            const type = blob.type || "application/octet-stream"
            const file = new File([blob], filename, { type })
            const data: ShareData = { files: [file], title: filename }
            if (navigator.canShare?.(data)) {
                await navigator.share(data)
                return
            }
        } catch (e) {
            const err = e as { name?: string }
            if (err?.name === "AbortError") return
            /* continuar */
        }
    }

    const blobUrl = window.URL.createObjectURL(blob)
    try {
        const a = document.createElement("a")
        a.href = blobUrl
        a.download = filename
        if (touch) {
            a.target = "_blank"
            a.rel = "noopener noreferrer"
        }
        a.style.display = "none"
        document.body.appendChild(a)
        a.click()
        document.body.removeChild(a)
    } finally {
        window.setTimeout(() => window.URL.revokeObjectURL(blobUrl), touch ? 120_000 : 15_000)
    }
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

function mapPhotoListResponse(
    data: ApiPhotoListResponse,
    pricePerPhoto?: number
): PaginatedAlbumPhotos {
    return {
        items: data.items.map((photo) =>
            mapApiPhotoToPhoto(photo, photo.watermark_url || undefined, pricePerPhoto)
        ),
        total: data.total,
        page: data.page,
        pageSize: data.page_size,
        hasMore: data.has_more,
    }
}

/**
 * Busca uma página de fotos do álbum (ou IDs específicos com `photoIds`).
 */
export async function fetchPhotosByAlbumPage(
    albumId: string,
    options?: {
        page?: number
        pageSize?: number
        pricePerPhoto?: number
        photoIds?: string[]
    }
): Promise<PaginatedAlbumPhotos> {
    const page = options?.page ?? 1
    const pageSize = Math.min(
        MAX_ALBUM_PHOTOS_PAGE_SIZE,
        Math.max(1, options?.pageSize ?? DEFAULT_ALBUM_PHOTOS_PAGE_SIZE)
    )
    const url = new URL(`${API_BASE_URL}${API_ENDPOINTS.photosByAlbum(albumId)}`)
    if (options?.photoIds?.length) {
        url.searchParams.set("ids", options.photoIds.join(","))
    } else {
        url.searchParams.set("page", String(page))
        url.searchParams.set("page_size", String(pageSize))
    }

    const token = getAccessToken()
    const headers: Record<string, string> = { "Content-Type": "application/json" }
    if (token) headers.Authorization = `Bearer ${token}`

    const response = await fetch(url.toString(), {
        method: "GET",
        headers,
        cache: "no-store",
    })

    if (!response.ok) {
        throw new Error(`Failed to fetch photos: ${response.statusText}`)
    }

    const data: ApiPhotoListResponse = await response.json()
    return mapPhotoListResponse(data, options?.pricePerPhoto)
}

/**
 * Busca fotos por IDs (checkout) ou todas as páginas quando necessário.
 */
export async function fetchPhotosByAlbumId(
    albumId: string,
    pricePerPhoto?: number,
    photoIds?: string[]
): Promise<Photo[]> {
    try {
        if (photoIds?.length) {
            const page = await fetchPhotosByAlbumPage(albumId, {
                photoIds,
                pricePerPhoto,
            })
            return page.items
        }

        const all: Photo[] = []
        let pageNum = 1
        while (true) {
            const batch = await fetchPhotosByAlbumPage(albumId, {
                page: pageNum,
                pageSize: MAX_ALBUM_PHOTOS_PAGE_SIZE,
                pricePerPhoto,
            })
            all.push(...batch.items)
            if (!batch.hasMore) break
            pageNum += 1
        }
        return all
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

/** Máximo de ficheiros numa única partilha nativa (iOS/Android); acima disso descarrega uma a uma. */
const MAX_GALLERY_SHARE_FILES = 20

async function fetchPhotoDownloadPresignedUrl(photoId: string): Promise<string> {
    const token = getAccessToken()
    const response = await fetch(`${API_BASE_URL}${API_ENDPOINTS.photoDownload(photoId)}`, {
        method: "GET",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
    })

    if (!response.ok) {
        let errorMessage = response.statusText
        try {
            const errorData = (await response.json()) as { detail?: string; message?: string }
            errorMessage = errorData.detail || errorData.message || errorMessage
        } catch {
            /* ignore */
        }
        throw new Error(errorMessage)
    }

    const data = (await response.json()) as { download_url: string }
    const downloadUrl = data?.download_url
    if (!downloadUrl) {
        throw new Error("URL de download não retornada pelo servidor")
    }
    return downloadUrl
}

async function fetchImageFileFromPresignedDownloadUrl(photoId: string, downloadUrl: string): Promise<File> {
    const imageResponse = await fetch(downloadUrl, { mode: "cors" })
    if (!imageResponse.ok) throw new Error("Falha ao baixar imagem")
    const blob = await imageResponse.blob()
    const ext = /\.(jpe?g|png|gif|webp)$/i.exec(downloadUrl)?.[1]?.toLowerCase()
    const suffix = ext === "jpeg" ? "jpg" : ext || "jpg"
    const mime = blob.type || (suffix === "jpg" ? "image/jpeg" : `image/${suffix}`)
    return new File([blob], `foto-${photoId}.${suffix}`, { type: mime })
}

export type PresignedPhotoRow = { photoId: string; downloadUrl: string }

/**
 * Grava várias imagens (galeria / partilha): no telemóvel tenta `navigator.share` com todos os ficheiros;
 * senão abre cada URL (Safari iOS) ou descarrega via blob no desktop.
 */
export async function downloadImagesFromPresignedRows(rows: PresignedPhotoRow[]): Promise<void> {
    if (rows.length === 0) return

    const tryBatchShare =
        isTouchGalleryDevice() &&
        typeof navigator !== "undefined" &&
        "share" in navigator &&
        "canShare" in navigator &&
        rows.length <= MAX_GALLERY_SHARE_FILES

    if (tryBatchShare) {
        try {
            const files: File[] = []
            for (const { photoId, downloadUrl } of rows) {
                files.push(await fetchImageFileFromPresignedDownloadUrl(photoId, downloadUrl))
            }
            const sharePayload: ShareData = { files, title: `${rows.length} fotos` }
            if (navigator.canShare?.(sharePayload)) {
                await navigator.share(sharePayload)
                return
            }
        } catch (e) {
            const err = e as { name?: string }
            if (err?.name === "AbortError") return
            /* continuar */
        }
    }

    for (let i = 0; i < rows.length; i++) {
        const { photoId, downloadUrl } = rows[i]
        if (isAppleTouchDevice()) {
            triggerIosFriendlyPresignedDownload(downloadUrl)
        } else {
            try {
                const imageResponse = await fetch(downloadUrl, { mode: "cors" })
                if (!imageResponse.ok) throw new Error("Falha ao baixar imagem")
                const blob = await imageResponse.blob()
                const ext = /\.(jpe?g|png|gif|webp)$/i.exec(downloadUrl)?.[1]?.toLowerCase()
                const suffix = ext === "jpeg" ? "jpg" : ext || "jpg"
                await triggerBlobDownload(blob, `foto-${photoId}.${suffix}`)
            } catch {
                window.open(downloadUrl, "_blank", "noopener,noreferrer")
            }
        }
        if (i < rows.length - 1) {
            await new Promise((r) => setTimeout(r, 500))
        }
    }
}

/**
 * Várias fotos com sessão (Minhas fotos / pagamento): obtém URL por foto no backend e grava como imagens.
 */
export async function downloadPhotosAsGalleryFiles(photoIds: string[]): Promise<void> {
    const ids = [...new Set(photoIds.map((id) => id.trim()).filter(Boolean))]
    if (ids.length === 0) {
        throw new Error("Nenhuma foto selecionada")
    }
    const rows: PresignedPhotoRow[] = []
    for (const id of ids) {
        rows.push({ photoId: id, downloadUrl: await fetchPhotoDownloadPresignedUrl(id) })
    }
    await downloadImagesFromPresignedRows(rows)
}

/**
 * Faz download de uma foto (original sem watermark)
 * Permite download se:
 * - O álbum permite download gratuito, OU
 * - O preço por foto é 0.00, OU
 * - O usuário comprou a foto
 */
export async function downloadPhoto(photoId: string): Promise<void> {
    try {
        const downloadUrl = await fetchPhotoDownloadPresignedUrl(photoId)

        if (isAppleTouchDevice()) {
            triggerIosFriendlyPresignedDownload(downloadUrl)
            return
        }

        // Desktop / Android: fetch + blob; no Android a partilha nativa (triggerBlobDownload) ajuda a gravar na galeria
        try {
            const imageResponse = await fetch(downloadUrl, { mode: "cors" })
            if (!imageResponse.ok) throw new Error("Falha ao baixar imagem")
            const blob = await imageResponse.blob()
            const ext = /\.(jpe?g|png|gif|webp)$/i.exec(downloadUrl)?.[1]?.toLowerCase()
            const suffix = ext === "jpeg" ? "jpg" : ext || "jpg"
            await triggerBlobDownload(blob, `foto-${photoId}.${suffix}`)
        } catch {
            window.open(downloadUrl, "_blank", "noopener,noreferrer")
        }
    } catch (error) {
        console.error("Error downloading photo:", error)
        throw error
    }
}

/**
 * Descarrega várias fotos num único ZIP (POST /api/photos/download-zip).
 * Mantido para integrações; no site prefira `downloadPhotosAsGalleryFiles` para o utilizador gravar imagens.
 */
export interface ShareDownloadLinkResult {
  token: string
  expires_at: string
}

/**
 * Gera JWT para terceiros descarregarem o ficheiro (ZIP no endpoint de partilha) sem login.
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
 * Descarrega ZIP usando token de partilha (GET sem Authorization). Legado; prefira `downloadSharedPhotosFromShareToken`.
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
  await triggerBlobDownload(blob, `registraae-fotos-partilha-${Date.now()}.zip`)
}

/** Manifesto JSON (URLs pré-assinadas) para o mesmo JWT que o ZIP de partilha. */
export async function fetchShareDownloadManifest(shareToken: string): Promise<PresignedPhotoRow[]> {
  const t = shareToken.trim()
  if (!t) {
    throw new Error("Token em falta")
  }
  const q = encodeURIComponent(t)
  const response = await fetch(
    `${API_BASE_URL}${API_ENDPOINTS.photosShareDownloadManifest}?token=${q}`,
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

  const data = (await response.json()) as {
    photos?: { photo_id: string; download_url: string }[]
  }
  return (data.photos ?? []).map((p) => ({
    photoId: String(p.photo_id),
    downloadUrl: p.download_url,
  }))
}

/** Abrir link de partilha sem login: grava imagens na galeria (sem ZIP). */
export async function downloadSharedPhotosFromShareToken(shareToken: string): Promise<void> {
  const rows = await fetchShareDownloadManifest(shareToken)
  if (rows.length === 0) {
    throw new Error("O link não contém fotos.")
  }
  await downloadImagesFromPresignedRows(rows)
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
  await triggerBlobDownload(blob, `registraae-fotos-${Date.now()}.zip`)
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
 * Re-enfileira fotos presas em pending/processing (worker Celery parado ou tarefa perdida).
 */
export async function requeueAlbumPendingPhotos(albumId: string): Promise<{
    requeuedFull: number
    requeuedWatermark: number
    healed: number
    skipped: number
    total: number
}> {
    const token = getAccessToken()
    if (!token) {
        throw new Error("Usuário não autenticado. Por favor, faça login novamente.")
    }

    const response = await fetch(`${API_BASE_URL}${API_ENDPOINTS.requeueAlbumPhotos(albumId)}`, {
        method: "POST",
        headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
        },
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

    const data = (await response.json()) as {
        requeued_full: number
        requeued_watermark: number
        healed?: number
        skipped: number
        total: number
    }
    return {
        requeuedFull: data.requeued_full,
        requeuedWatermark: data.requeued_watermark,
        healed: data.healed ?? 0,
        skipped: data.skipped,
        total: data.total,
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
