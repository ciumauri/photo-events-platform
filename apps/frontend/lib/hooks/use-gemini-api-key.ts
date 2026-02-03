/**
 * Hook customizado para gerenciar API Key do Google Gemini
 * Fornece estado e funções para verificar, salvar e remover API Key
 */

import { useState, useEffect, useCallback } from "react"
import {
  saveGeminiApiKey,
  getGeminiApiKeyStatus,
  deleteGeminiApiKey,
  type GeminiApiKeyResponse,
} from "@/lib/api/auth"
import { validateApiKey as validateApiKeyRequest } from "@/lib/api/nano-banana"
import { toast } from "@/lib/utils/toast"

interface UseGeminiApiKeyReturn {
  hasApiKey: boolean | null // null = ainda verificando
  isChecking: boolean
  isLoading: boolean
  error: string | null
  checkStatus: () => Promise<void>
  saveApiKey: (apiKey: string) => Promise<boolean>
  removeApiKey: () => Promise<boolean>
  validateApiKey: (apiKey: string) => Promise<boolean>
}

/**
 * Hook para gerenciar API Key do Google Gemini
 * 
 * @example
 * ```tsx
 * const { hasApiKey, saveApiKey, validateApiKey } = useGeminiApiKey()
 * 
 * const handleSave = async () => {
 *   const isValid = await validateApiKey(apiKey)
 *   if (isValid) {
 *     await saveApiKey(apiKey)
 *   }
 * }
 * ```
 */
export function useGeminiApiKey(): UseGeminiApiKeyReturn {
  const [hasApiKey, setHasApiKey] = useState<boolean | null>(null)
  const [isChecking, setIsChecking] = useState(true)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const checkStatus = useCallback(async () => {
    setIsChecking(true)
    setError(null)
    try {
      const response = await getGeminiApiKeyStatus()
      setHasApiKey(response.has_api_key)
    } catch (err) {
      console.error("Erro ao verificar status da API Key:", err)
      setError(err instanceof Error ? err.message : "Erro ao verificar status")
      setHasApiKey(false)
    } finally {
      setIsChecking(false)
    }
  }, [])

  const validateApiKey = useCallback(async (apiKey: string): Promise<boolean> => {
    if (!apiKey || apiKey.trim().length < 10) {
      toast.error("API Key inválida", {
        description: "A chave deve ter pelo menos 10 caracteres.",
      })
      return false
    }

    try {
      // Usar endpoint de validação dedicado (mais leve e eficiente)
      const result = await validateApiKeyRequest(apiKey.trim())
      
      if (result.valid) {
        toast.success("API Key válida!", {
          description: "A chave foi validada com sucesso.",
        })
        return true
      } else {
        // Se a validação falhou mas a mensagem indica que pode estar correta,
        // permitir salvar mesmo assim
        if (result.message.includes("pode estar correta") || 
            result.message.includes("Erro ao validar")) {
          toast.warning("Validação inconclusiva", {
            description: result.message + " Você pode tentar salvar mesmo assim.",
          })
          // Retornar true para permitir salvar (com aviso)
          return true
        } else {
          toast.error("API Key inválida", {
            description: result.message,
          })
          return false
        }
      }
    } catch (err) {
      // Erro de rede ou outro problema - permitir salvar com aviso
      console.warn("Erro ao validar API Key:", err)
      toast.warning("Não foi possível validar a API Key", {
        description: "Erro de conexão. A chave pode estar correta. Você pode tentar salvar mesmo assim.",
      })
      // Retornar true para permitir salvar (com aviso)
      return true
    }
  }, [])

  const saveApiKey = useCallback(async (apiKey: string): Promise<boolean> => {
    setIsLoading(true)
    setError(null)

    try {
      // Validar antes de salvar
      const isValid = await validateApiKey(apiKey)
      if (!isValid) {
        setIsLoading(false)
        return false
      }

      const response = await saveGeminiApiKey(apiKey.trim())
      setHasApiKey(response.has_api_key)
      toast.success("API Key salva com sucesso!", {
        description: "Agora você usa sua própria cota do Google Gemini.",
      })
      return true
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Erro ao salvar API Key"
      setError(errorMessage)
      toast.error("Erro ao salvar API Key", {
        description: errorMessage,
      })
      return false
    } finally {
      setIsLoading(false)
    }
  }, [validateApiKey])

  const removeApiKey = useCallback(async (): Promise<boolean> => {
    setIsLoading(true)
    setError(null)

    try {
      const response = await deleteGeminiApiKey()
      setHasApiKey(response.has_api_key)
      toast.success("API Key removida com sucesso!")
      return true
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Erro ao remover API Key"
      setError(errorMessage)
      toast.error("Erro ao remover API Key", {
        description: errorMessage,
      })
      return false
    } finally {
      setIsLoading(false)
    }
  }, [])

  // Verificar status ao montar o componente
  useEffect(() => {
    checkStatus()
  }, [checkStatus])

  return {
    hasApiKey,
    isChecking,
    isLoading,
    error,
    checkStatus,
    saveApiKey,
    removeApiKey,
    validateApiKey,
  }
}
