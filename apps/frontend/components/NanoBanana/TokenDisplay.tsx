/**
 * Componente para exibir saldo de tokens Nano Banana
 */

import { useEffect, useState } from 'react'
import { adminGetTokenBalance } from '@/lib/api/nano-banana'

interface TokenDisplayProps {
  className?: string
  refreshInterval?: number // ms para auto-refresh
}

export function TokenDisplay({ className = '', refreshInterval = 30000 }: TokenDisplayProps) {
  const [tokens, setTokens] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchTokens = async () => {
    try {
      setLoading(true)
      const data = await adminGetTokenBalance()
      setTokens(data)
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar tokens')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchTokens()

    // Auto-refresh
    if (refreshInterval > 0) {
      const interval = setInterval(fetchTokens, refreshInterval)
      return () => clearInterval(interval)
    }
  }, [refreshInterval])

  if (loading) {
    return (
      <div className={`animate-pulse bg-gray-200 h-24 rounded ${className}`}>
        <div className="h-4 bg-gray-300 rounded w-3/4 mb-2"></div>
        <div className="h-3 bg-gray-300 rounded w-1/2"></div>
      </div>
    )
  }

  if (error) {
    return (
      <div className={`bg-red-50 border border-red-200 p-4 rounded ${className}`}>
        <p className="text-red-700 text-sm">{error}</p>
        <button
          onClick={fetchTokens}
          className="mt-2 text-red-600 hover:text-red-800 text-sm underline"
        >
          Tentar novamente
        </button>
      </div>
    )
  }

  if (!tokens) {
    return null
  }

  const percentageUsed = tokens.monthly_limit > 0 
    ? Math.round((tokens.total_used / tokens.monthly_limit) * 100) 
    : 0

  const planColors: Record<string, string> = {
    free: 'bg-blue-50 border-blue-200 text-blue-900',
    basic: 'bg-green-50 border-green-200 text-green-900',
    pro: 'bg-purple-50 border-purple-200 text-purple-900',
    enterprise: 'bg-orange-50 border-orange-200 text-orange-900'
  }

  const planColor = planColors[tokens.plan] || planColors.free

  return (
    <div className={`border rounded-lg p-4 ${planColor} ${className}`}>
      <div className="flex justify-between items-center mb-3">
        <div>
          <h3 className="font-semibold text-lg">Tokens Nano Banana</h3>
          <p className="text-sm opacity-75">Plano: {tokens.plan.toUpperCase()}</p>
        </div>
        <button
          onClick={fetchTokens}
          className="text-xs opacity-50 hover:opacity-100"
          title="Atualizar"
        >
          ↻
        </button>
      </div>

      <div className="space-y-2">
        {/* Barra de progresso */}
        <div>
          <div className="flex justify-between text-sm mb-1">
            <span>Saldo</span>
            <span className="font-semibold">{tokens.balance} / {tokens.monthly_limit}</span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-2">
            <div
              className="bg-green-500 h-2 rounded-full transition-all"
              style={{ width: `${((tokens.monthly_limit - tokens.balance) / tokens.monthly_limit) * 100}%` }}
            ></div>
          </div>
        </div>

        {/* Estatísticas */}
        <div className="text-sm">
          <p>
            <span className="opacity-75">Usado este mês:</span>{' '}
            <span className="font-semibold">{tokens.total_used} tokens ({percentageUsed}%)</span>
          </p>
          {tokens.reset_date && (
            <p className="opacity-75 text-xs">
              Reset em: {new Date(tokens.reset_date).toLocaleDateString('pt-BR')}
            </p>
          )}
        </div>
      </div>

      {tokens.balance < 10 && (
        <div className="mt-3 p-2 bg-yellow-100 rounded text-yellow-900 text-sm">
          ⚠️ Saldo baixo. Considere fazer upgrade do plano.
        </div>
      )}
    </div>
  )
}
