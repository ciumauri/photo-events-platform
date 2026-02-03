/**
 * API client para Nano Banana (Image Processing)
 * Modelo: Assinatura anual com limite mensal de fotos processadas
 */

import { API_BASE_URL } from './config'
import { getAccessToken } from './auth'

const NANO_BANANA_API = `${API_BASE_URL}/api/nano-banana`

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

async function nanoBananaFetch(
  path: string,
  options: RequestInit = {}
): Promise<any> {
  const token = getAccessToken()
  if (!token) {
    throw new Error('Não autenticado')
  }

  const response = await fetch(`${NANO_BANANA_API}${path}`, {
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
  return nanoBananaFetch('/usage')
}

/**
 * Processar um álbum inteiro em batch (main endpoint)
 * Este é o endpoint principal para o novo modelo
 */
export async function batchProcessAlbum(
  albumId: string,
  photoIds: string[]
): Promise<BatchProcessResult> {
  return nanoBananaFetch(`/albums/${albumId}/import-batch`, {
    method: 'POST',
    body: JSON.stringify({
      photo_ids: photoIds,
    }),
  })
}

/**
 * Processar uma foto individual com Nano Banana
 */
export async function processPhoto(
  photoId: string
): Promise<ProcessPhotoResponse> {
  return nanoBananaFetch(`/photos/${photoId}/process`, {
    method: 'POST',
    body: JSON.stringify({}),
  })
}

interface EditImageRequest {
  prompt: string
  original_image_b64: string // Imagem em base64 (com ou sem prefixo data:image/...)
}

interface EditImageResponse {
  success: boolean
  image_b64?: string // Imagem editada em base64 (formato: data:image/png;base64,...)
  message: string
}

/**
 * Valida uma API Key do Google Gemini sem fazer processamento de imagem
 * 
 * @param apiKey - API Key a ser validada
 * @returns Se a chave é válida e mensagem
 */
export async function validateApiKey(apiKey: string): Promise<{ valid: boolean; message: string }> {
  const token = getAccessToken()
  
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  }
  
  // Adicionar token se disponível (opcional para validação)
  if (token) {
    headers.Authorization = `Bearer ${token}`
  }

  const response = await fetch(`${NANO_BANANA_API}/validate-api-key`, {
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
 * Edita uma imagem usando Nano Banana com a chave do usuário (BYOK)
 * 
 * Este endpoint permite que o usuário use sua própria API Key do Google Gemini,
 * passando-a no header 'user-key'. A imagem editada é retornada em base64.
 * 
 * @param prompt - Descrição do que editar na imagem
 * @param originalImageBase64 - Imagem original em base64 (com ou sem prefixo data:image/...)
 * @param userApiKey - API Key do Google Gemini do usuário (opcional se já cadastrada no banco)
 * @returns Imagem editada em base64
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

  // Adicionar chave do usuário no header se fornecida
  if (userApiKey) {
    headers['user-key'] = userApiKey
  }

  const response = await fetch(`${NANO_BANANA_API}/edit-image`, {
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

/**
 * Deprecated - Funções antigas para compatibilidade
 */
export async function adminGetTokenBalance(): Promise<UsageInfo> {
  return getUsageInfo()
}

export async function adminCheckPhotoQuality(photoId: string): Promise<any> {
  console.warn('adminCheckPhotoQuality is deprecated')
  return { photo_id: photoId, passed: true, can_process: true }
}

export async function adminProcessPhoto(photoId: string): Promise<ProcessPhotoResponse> {
  return processPhoto(photoId)
}

export async function adminGetTransactions(): Promise<any[]> {
  console.warn('adminGetTransactions is deprecated in new model')
  return []
}

export async function adminUpgradePlan(): Promise<any> {
  console.warn('adminUpgradePlan is deprecated - handled by subscription')
  return { success: false }
}
