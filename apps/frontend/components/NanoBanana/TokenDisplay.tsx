'use client'

import { useState, useEffect } from 'react'
import { adminGetTokenBalance } from '@/lib/api/nano-banana'

export function TokenDisplay() {
  const [balance, setBalance] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    loadBalance()
  }, [])

  async function loadBalance() {
    try {
      setLoading(true)
      const data = await adminGetTokenBalance()
      setBalance(data)
      setError(null)
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  if (loading) return <div className="p-4">Carregando...</div>
  if (error) return <div className="p-4 text-red-600">Erro: {error}</div>
  if (!balance) return null

  const percentage = (balance.balance / balance.monthly_limit) * 100

  return (
    <div className="bg-white rounded-lg shadow p-6 max-w-sm">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-bold">Nano Banana</h3>
        <span className="bg-blue-100 text-blue-800 px-3 py-1 rounded-full text-sm font-semibold">
          {balance.plan.charAt(0).toUpperCase() + balance.plan.slice(1)}
        </span>
      </div>

      <div className="mb-6">
        <div className="flex justify-between items-center mb-2">
          <span className="text-gray-600">Saldo de Tokens</span>
          <span className="text-2xl font-bold text-blue-600">{balance.balance}</span>
        </div>
        <div className="w-full bg-gray-200 rounded-full h-2">
          <div
            className="bg-blue-600 h-2 rounded-full transition-all duration-300"
            style={{ width: `${Math.min(percentage, 100)}%` }}
          />
        </div>
        <p className="text-sm text-gray-500 mt-1">
          {balance.balance} de {balance.monthly_limit} tokens
        </p>
      </div>

      <div className="space-y-3 mb-6">
        <div className="flex justify-between text-sm">
          <span className="text-gray-600">Total Usado</span>
          <span className="font-semibold">{balance.total_used} tokens</span>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-gray-600">Próximo Reset</span>
          <span className="font-semibold">
            {balance.monthly_reset_date
              ? new Date(balance.monthly_reset_date).toLocaleDateString('pt-BR')
              : 'N/A'}
          </span>
        </div>
      </div>

      {balance.balance < 50 && (
        <div className="bg-yellow-50 border border-yellow-200 rounded p-3 text-yellow-800 text-sm">
          ⚠️ Saldo baixo! Considere fazer upgrade.
        </div>
      )}

      <button
        onClick={loadBalance}
        className="w-full mt-4 bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2 px-4 rounded transition"
      >
        Atualizar Saldo
      </button>
    </div>
  )
}
