/**
 * API client para processamento de imagens com IA (Hugging Face / processamento local).
 * Processamento no upload: use treat_with_ai em upload-photo.ts.
 */

import { API_BASE_URL } from './config'
import { getAccessToken } from './auth'

const PHOTO_AI_API = `${API_BASE_URL}/api/photo-ai`

interface UsageInfo {
  photos_processed_this_month: number
  monthly_limit: number
  remaining: number
  percentage_used: number
  plan: 'free' | 'pro' | 'pro_plus' | 'enterprise'
  last_reset: string
}

interface BatchProcessResult {
  success: boolean
  album_id: string
  processed_count: number
  skipped_count: number
  failed_count: number
  processed: number
  filtered_out: number
  usage_after: UsageInfo
}

interface ProcessPhotoResponse {
  success: boolean
  photo_id: string
  processed_at: string
  usage_remaining: number
}

async function photoAiFetch(
  path: string,
  options: RequestInit = {}
): Promise<any> {
  const token = getAccessToken()
  if (!token) {
    throw new Error('Não autenticado')
  }

  const response = await fetch(`${PHOTO_AI_API}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...options.headers,
    },
  })

  if (!response.ok) {
    let error = `HTTP ${response.status}`
    try {
      const data = await response.json()
      error = data.detail || data.message || error
    } catch {
      // ignore
    }
    throw new Error(error)
  }

  return response.json()
}

/**
 * Obter informações de uso mensal do usuário
 */
export async function getUsageInfo(): Promise<UsageInfo> {
  return photoAiFetch('/usage')
}

/**
 * Processar um álbum inteiro em batch (main endpoint)
 */
export async function batchProcessAlbum(
  albumId: string,
  photoIds: string[]
): Promise<BatchProcessResult> {
  return photoAiFetch(`/albums/${albumId}/import-batch`, {
    method: 'POST',
    body: JSON.stringify({
      photo_ids: photoIds,
    }),
  })
}

/**
 * Processar uma foto individual com IA
 */
export async function processPhoto(
  photoId: string
): Promise<ProcessPhotoResponse> {
  return photoAiFetch(`/photos/${photoId}/process`, {
    method: 'POST',
    body: JSON.stringify({}),
  })
}

interface EditImageRequest {
  prompt: string
  original_image_b64: string
}

interface EditImageResponse {
  success: boolean
  image_b64?: string
  message: string
}

/**
 * Valida uma API Key (BYOK - Gemini ou outro provedor)
 */
export async function validateApiKey(apiKey: string): Promise<{ valid: boolean; message: string }> {
  const token = getAccessToken()

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  }

  if (token) {
    headers.Authorization = `Bearer ${token}`
  }

  const response = await fetch(`${PHOTO_AI_API}/validate-api-key`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      api_key: apiKey,
    }),
  })

  if (!response.ok) {
    let error = `HTTP ${response.status}`
    try {
      const data = await response.json()
      error = data.detail || data.message || error
    } catch {
      // ignore
    }
    return {
      valid: false,
      message: error,
    }
  }

  return response.json()
}

/**
 * Edita uma imagem com IA (BYOK ou chave do sistema).
 */
export async function editImage(
  prompt: string,
  originalImageBase64: string,
  userApiKey?: string
): Promise<EditImageResponse> {
  const token = getAccessToken()
  if (!token) {
    throw new Error('Não autenticado')
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  }

  if (userApiKey) {
    headers['user-key'] = userApiKey
  }

  const response = await fetch(`${PHOTO_AI_API}/edit-image`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      prompt,
      original_image_b64: originalImageBase64,
    }),
  })

  if (!response.ok) {
    let error = `HTTP ${response.status}`
    try {
      const data = await response.json()
      error = data.detail || data.message || error
    } catch {
      // ignore
    }
    throw new Error(error)
  }

  return response.json()
}

export async function adminGetTokenBalance(): Promise<UsageInfo> {
  return getUsageInfo()
}

export async function adminCheckPhotoQuality(photoId: string): Promise<any> {
  return { photo_id: photoId, passed: true, can_process: true }
}

export async function adminProcessPhoto(photoId: string): Promise<ProcessPhotoResponse> {
  return processPhoto(photoId)
}

export async function adminGetTransactions(): Promise<any[]> {
  return []
}

export async function adminUpgradePlan(): Promise<any> {
  return { success: false }
}
