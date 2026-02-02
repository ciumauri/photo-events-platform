/**
 * API client para Nano Banana (Image Processing)
 */

import { API_BASE_URL } from './config'
import { getAccessToken } from './auth'

const NANO_BANANA_API = `${API_BASE_URL}/api/nano-banana`

interface TokenBalance {
  balance: number
  plan: 'free' | 'basic' | 'pro' | 'enterprise'
  total_used: number
  monthly_reset_date?: string
}

interface QualityCheckResult {
  photo_id: string
  passed: boolean
  issues: Array<{
    type: string
    severity: 'low' | 'warning' | 'high'
    score?: number
    message: string
    similar_to?: string
  }>
  can_process: boolean
  recommendation?: string
}

interface ProcessingResult {
  success: boolean
  photo_id: string
  processed_photo_url: string
  tokens_used: number
  tokens_remaining: number
  processing_time_ms: number
}

interface Transaction {
  id: string
  photo_id: string
  tokens_used: number
  status: 'pending' | 'completed' | 'failed'
  created_at: string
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
 * Obter saldo de tokens do usuário
 */
export async function adminGetTokenBalance(): Promise<TokenBalance> {
  return nanoBananaFetch('/tokens')
}

/**
 * Verificar qualidade de foto
 */
export async function adminCheckPhotoQuality(
  photoId: string
): Promise<QualityCheckResult> {
  return nanoBananaFetch(`/photos/${photoId}/quality-check`)
}

/**
 * Processar foto com Nano Banana
 */
export async function adminProcessPhoto(
  photoId: string,
  prompt: string,
  options?: {
    style?: string
    advanced_options?: Record<string, any>
  }
): Promise<ProcessingResult> {
  const body = {
    prompt,
    ...options,
  }

  return nanoBananaFetch(`/photos/${photoId}/process`, {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

/**
 * Obter histórico de transações
 */
export async function adminGetTransactions(
  skip: number = 0,
  limit: number = 10
): Promise<Transaction[]> {
  return nanoBananaFetch(`/transactions?skip=${skip}&limit=${limit}`)
}

/**
 * Fazer upgrade de plano
 */
export async function adminUpgradePlan(
  plan: 'basic' | 'pro' | 'enterprise'
): Promise<{
  success: boolean
  new_plan: string
  new_balance: number
  monthly_limit: number
}> {
  return nanoBananaFetch('/upgrade-plan', {
    method: 'POST',
    body: JSON.stringify({ plan }),
  })
}
