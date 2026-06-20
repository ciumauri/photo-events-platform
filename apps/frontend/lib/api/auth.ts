/**
 * API functions para autenticação
 */

import { API_BASE_URL } from "./config"

/**
 * Classe de erro customizada para erros de autenticação
 * Não é capturada pelo error boundary do Next.js
 */
export class AuthError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "AuthError"
    // Marcar como erro tratado para não aparecer no overlay do Next.js
    Object.setPrototypeOf(this, AuthError.prototype)
  }
}

export interface RegisterData {
  email: string
  password: string
  role?: "CLIENT" | "PHOTOGRAPHER"
}

export interface LoginData {
  email: string
  password: string
}

export interface User {
  id: string
  email: string
  role: "CLIENT" | "PHOTOGRAPHER" | "ADMIN"
  plan?: string
  slug?: string | null
  created_at?: string
  badge_image_url?: string | null
  payout_pix_key?: string | null
  payout_pix_key_type?: string | null
  payout_account_holder?: string | null
}

export interface AuthResponse {
  access_token: string
  refresh_token: string
  token_type: string
  user: User
}

export type PayoutPixKeyType = "email" | "cpf" | "cnpj" | "phone" | "random"

export interface PayoutProfileUpdate {
  payout_pix_key?: string | null
  payout_pix_key_type?: PayoutPixKeyType | null
  payout_account_holder?: string | null
}

/**
 * Cadastra ou atualiza dados PIX para receber repasses (fotógrafo).
 */
export async function updatePayoutProfile(data: PayoutProfileUpdate): Promise<User> {
  const token = getAccessToken()
  if (!token) throw new Error("Usuário não autenticado")

  const response = await fetch(`${API_BASE_URL}/api/auth/payout-profile`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(data),
  })

  if (!response.ok) {
    const errBody = await response.json().catch(() => ({}))
    throw new Error(typeof errBody.detail === "string" ? errBody.detail : "Erro ao salvar dados PIX")
  }

  const user = await response.json()
  if (typeof window !== "undefined") {
    localStorage.setItem("user", JSON.stringify(user))
  }
  return user
}

/**
 * Registra um novo usuário
 */
export async function register(data: RegisterData): Promise<User> {
  try {
    const response = await fetch(`${API_BASE_URL}/api/auth/register`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email: data.email,
        password: data.password,
        role: data.role || "CLIENT",
      }),
    })

    if (!response.ok) {
      let errorMessage = "Erro ao registrar usuário"
      try {
        const error = await response.json()
        errorMessage = error.detail || error.message || errorMessage
      } catch {
        // Se não conseguir ler JSON, usar mensagem padrão
        errorMessage = `Erro ${response.status}: ${response.statusText}`
      }
      throw new Error(errorMessage)
    }

    return await response.json()
  } catch (error) {
    console.error("Error registering user:", error)
    // Melhorar mensagem de erro para erros de rede/CORS
    if (error instanceof TypeError && error.message.includes("fetch")) {
      throw new Error("Erro de conexão. Verifique sua internet e tente novamente.")
    }
    throw error
  }
}

/**
 * Faz login e retorna tokens
 */
export async function login(data: LoginData): Promise<AuthResponse> {
  try {
    const response = await fetch(`${API_BASE_URL}/api/auth/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(data),
    })

    if (!response.ok) {
      let errorMessage = "Email ou senha incorretos"
      try {
        const error = await response.json()
        errorMessage = error.detail || error.message || errorMessage
      } catch {
        // Se não conseguir ler JSON, usar mensagem padrão
        errorMessage = `Erro ${response.status}: ${response.statusText}`
      }
      // Usar AuthError ao invés de Error para não aparecer no overlay do Next.js
      throw new AuthError(errorMessage)
    }

    const authData = await response.json()

    // Salvar tokens no localStorage
    if (typeof window !== "undefined") {
      localStorage.setItem("access_token", authData.access_token)
      localStorage.setItem("refresh_token", authData.refresh_token)
      localStorage.setItem("user", JSON.stringify(authData.user))
    }

    return authData
  } catch (error) {
    // Se já for AuthError, apenas relançar
    if (error instanceof AuthError) {
      throw error
    }
    // Para outros erros, usar warn ao invés de error para não aparecer no overlay
    if (process.env.NODE_ENV === 'development') {
      console.warn("Error logging in:", error)
    }
    // Melhorar mensagem de erro para erros de rede/CORS
    if (error instanceof TypeError && error.message.includes("fetch")) {
      throw new AuthError("Erro de conexão. Verifique sua internet e tente novamente.")
    }
    // Para erros desconhecidos, criar AuthError
    throw new AuthError(error instanceof Error ? error.message : "Erro ao fazer login")
  }
}

/** Solicita e-mail de redefinição de senha. */
export async function requestPasswordReset(email: string): Promise<{ message: string }> {
  const response = await fetch(`${API_BASE_URL}/api/auth/forgot-password`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email }),
  })

  if (!response.ok) {
    const data = await response.json().catch(() => ({}))
    throw new Error(
      typeof data.detail === "string" ? data.detail : "Erro ao solicitar redefinição de senha.",
    )
  }

  return response.json()
}

/** Redefine a senha com o token recebido por e-mail. */
export async function resetPassword(token: string, newPassword: string): Promise<{ message: string }> {
  const response = await fetch(`${API_BASE_URL}/api/auth/reset-password`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token, new_password: newPassword }),
  })

  if (!response.ok) {
    const data = await response.json().catch(() => ({}))
    throw new Error(
      typeof data.detail === "string"
        ? data.detail
        : "Link inválido ou expirado. Solicite uma nova redefinição.",
    )
  }

  return response.json()
}

/**
 * Faz logout
 */
export function logout(): void {
  if (typeof window !== "undefined") {
    localStorage.removeItem("access_token")
    localStorage.removeItem("refresh_token")
    localStorage.removeItem("user")
  }
}

/**
 * Exclui a conta do usuário (exclusão lógica - LGPD).
 * Após sucesso, limpa tokens e usuário do localStorage.
 */
export async function deleteAccount(): Promise<void> {
  const token = getAccessToken()
  if (!token) throw new Error("Usuário não autenticado")

  const response = await fetch(`${API_BASE_URL}/api/auth/me`, {
    method: "DELETE",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  })

  if (!response.ok) {
    let errorMessage = "Falha ao excluir conta"
    try {
      const error = await response.json()
      errorMessage = error.detail || error.message || errorMessage
    } catch {
      errorMessage = `${response.status}: ${response.statusText}`
    }
    throw new Error(errorMessage)
  }

  logout()
}

/**
 * Obtém token de acesso do localStorage
 */
export function getAccessToken(): string | null {
  if (typeof window === "undefined") return null
  return localStorage.getItem("access_token")
}

/** Grava sessão após checkout convidado (mesmas chaves que login). */
export function persistAuthSessionFromGuestCheckout(res: {
  access_token: string
  refresh_token: string
  user: { id: string; email: string; role: string; plan?: string | null; slug?: string | null }
}): void {
  if (typeof window === "undefined") return
  localStorage.setItem("access_token", res.access_token)
  localStorage.setItem("refresh_token", res.refresh_token)
  localStorage.setItem("user", JSON.stringify(res.user))
}

/** Troca magic link pós-compra por sessão JWT (auto-login). */
export async function exchangePostPurchaseToken(token: string): Promise<{
  access_token: string
  refresh_token: string
  token_type: string
  user: { id: string; email: string; role: string; plan?: string | null; slug?: string | null }
}> {
  const response = await fetch(
    `${API_BASE_URL}/api/auth/post-purchase-session?token=${encodeURIComponent(token)}`,
    { method: "POST" },
  )

  if (!response.ok) {
    const data = await response.json().catch(() => ({}))
    throw new Error(
      typeof data.detail === "string"
        ? data.detail
        : "Link inválido ou expirado. Faça login com seu email e senha.",
    )
  }

  return response.json()
}

/**
 * Obtém usuário do localStorage
 */
export function getStoredUser(): User | null {
  if (typeof window === "undefined") return null
  const userStr = localStorage.getItem("user")
  if (!userStr) return null
  try {
    return JSON.parse(userStr)
  } catch {
    return null
  }
}

/**
 * Verifica se usuário está autenticado
 */
export function isAuthenticated(): boolean {
  return getAccessToken() !== null
}

/**
 * Obtém informações do usuário autenticado
 */
export async function getCurrentUser(): Promise<User | null> {
  const token = getAccessToken()
  if (!token) return null

  try {
    const response = await fetch(`${API_BASE_URL}/api/auth/me`, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
    })

    if (!response.ok) {
      // Token inválido, fazer logout
      logout()
      return null
    }

    const user = await response.json()

    // Atualizar localStorage
    if (typeof window !== "undefined") {
      localStorage.setItem("user", JSON.stringify(user))
    }

    return user
  } catch (error) {
    console.error("Error fetching current user:", error)
    logout()
    return null
  }
}

/**
 * Atualiza o nick (slug) do usuário para a página pública: registraae.com/seu-nick
 */
export async function updateMySlug(slug: string): Promise<User> {
  const token = getAccessToken()
  if (!token) throw new Error("Usuário não autenticado")

  const response = await fetch(`${API_BASE_URL}/api/auth/slug`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ slug: slug.trim().toLowerCase() }),
  })

  if (!response.ok) {
    const data = await response.json().catch(() => ({}))
    throw new Error(data.detail || "Erro ao atualizar nick")
  }

  const user = await response.json()
  if (typeof window !== "undefined") {
    localStorage.setItem("user", JSON.stringify(user))
  }
  return user
}

/**
 * Envia imagem do badge do fotógrafo (Configurações). Máx. 2 MB.
 */
export async function uploadBadgeImage(file: File): Promise<User> {
  const token = getAccessToken()
  if (!token) throw new Error("Usuário não autenticado")

  const form = new FormData()
  form.append("file", file)

  const response = await fetch(`${API_BASE_URL}/api/auth/badge-image`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body: form,
  })

  if (!response.ok) {
    const data = await response.json().catch(() => ({}))
    throw new Error(
      typeof data.detail === "string" ? data.detail : "Erro ao enviar imagem do badge",
    )
  }

  const user = await response.json()
  if (typeof window !== "undefined") {
    localStorage.setItem("user", JSON.stringify(user))
  }
  return user
}

/**
 * Remove a imagem do badge do fotógrafo.
 */
export async function deleteBadgeImage(): Promise<User> {
  const token = getAccessToken()
  if (!token) throw new Error("Usuário não autenticado")

  const response = await fetch(`${API_BASE_URL}/api/auth/badge-image`, {
    method: "DELETE",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  })

  if (!response.ok) {
    const data = await response.json().catch(() => ({}))
    throw new Error(
      typeof data.detail === "string" ? data.detail : "Erro ao remover imagem do badge",
    )
  }

  const user = await response.json()
  if (typeof window !== "undefined") {
    localStorage.setItem("user", JSON.stringify(user))
  }
  return user
}

/**
 * Interface para resposta da API Key do Gemini
 */
export interface GeminiApiKeyResponse {
  has_api_key: boolean
  message: string
}

/**
 * Salva a API Key do Google Gemini do usuário (BYOK - Bring Your Own Key)
 * A chave é criptografada antes de ser armazenada no banco.
 */
export async function saveGeminiApiKey(apiKey: string): Promise<GeminiApiKeyResponse> {
  const token = getAccessToken()
  if (!token) throw new Error("Usuário não autenticado")

  if (!apiKey || apiKey.trim().length < 10) {
    throw new Error("API Key inválida. A chave deve ter pelo menos 10 caracteres.")
  }

  const response = await fetch(`${API_BASE_URL}/api/auth/gemini-api-key`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ api_key: apiKey.trim() }),
  })

  if (!response.ok) {
    const data = await response.json().catch(() => ({}))
    throw new Error(data.detail || "Erro ao salvar API Key")
  }

  return await response.json()
}

/**
 * Verifica se o usuário tem uma API Key cadastrada
 * Não retorna a API Key por segurança, apenas indica se está cadastrada.
 */
export async function getGeminiApiKeyStatus(): Promise<GeminiApiKeyResponse> {
  const token = getAccessToken()
  if (!token) throw new Error("Usuário não autenticado")

  const response = await fetch(`${API_BASE_URL}/api/auth/gemini-api-key`, {
    method: "GET",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
  })

  if (!response.ok) {
    const data = await response.json().catch(() => ({}))
    throw new Error(data.detail || "Erro ao verificar status da API Key")
  }

  return await response.json()
}

/**
 * Remove a API Key do usuário
 * Após remover, o sistema voltará a usar a API Key do sistema (se configurada).
 */
export async function deleteGeminiApiKey(): Promise<GeminiApiKeyResponse> {
  const token = getAccessToken()
  if (!token) throw new Error("Usuário não autenticado")

  const response = await fetch(`${API_BASE_URL}/api/auth/gemini-api-key`, {
    method: "DELETE",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
  })

  if (!response.ok) {
    const data = await response.json().catch(() => ({}))
    throw new Error(data.detail || "Erro ao remover API Key")
  }

  return await response.json()
}
