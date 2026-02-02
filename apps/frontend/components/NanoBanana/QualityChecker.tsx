'use client'

import { useState } from 'react'
import { adminCheckPhotoQuality } from '@/lib/api/nano-banana'

interface QualityCheckerProps {
  photoId: string
  onProcessClick?: () => void
}

export function QualityChecker({ photoId, onProcessClick }: QualityCheckerProps) {
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<any>(null)
  const [error, setError] = useState<string | null>(null)

  async function checkQuality() {
    try {
      setLoading(true)
      setError(null)
      const data = await adminCheckPhotoQuality(photoId)
      setResult(data)
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  if (!result) {
    return (
      <div className="bg-white rounded-lg shadow p-6 max-w-md">
        <h3 className="text-lg font-bold mb-4">Verificar Qualidade</h3>
        {error && <div className="text-red-600 mb-4">{error}</div>}
        <button
          onClick={checkQuality}
          disabled={loading}
          className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white font-semibold py-2 px-4 rounded transition"
        >
          {loading ? 'Analisando...' : 'Verificar Qualidade'}
        </button>
      </div>
    )
  }

  return (
    <div className="bg-white rounded-lg shadow p-6 max-w-md">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-bold">Resultado da Verificação</h3>
        {result.passed ? (
          <span className="text-green-600 text-2xl">✅</span>
        ) : (
          <span className="text-red-600 text-2xl">❌</span>
        )}
      </div>

      {result.issues && result.issues.length > 0 && (
        <div className="mb-4">
          <h4 className="font-semibold text-red-600 mb-2">Problemas Encontrados:</h4>
          <ul className="space-y-2">
            {result.issues.map((issue: any, idx: number) => (
              <li key={idx} className="text-sm bg-red-50 border border-red-200 rounded p-2">
                <div className="font-semibold text-red-700">{issue.type.toUpperCase()}</div>
                <div className="text-red-600">{issue.message}</div>
                {issue.score && <div className="text-gray-600 text-xs mt-1">Score: {issue.score.toFixed(2)}</div>}
              </li>
            ))}
          </ul>
        </div>
      )}

      {result.recommendation && (
        <div className="bg-blue-50 border border-blue-200 rounded p-3 text-blue-800 text-sm mb-4">
          💡 <strong>Recomendação:</strong> {result.recommendation}
        </div>
      )}

      <div className={`p-3 rounded text-center mb-4 ${result.can_process ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-800'}`}>
        {result.can_process ? (
          <p className="font-semibold">✅ Foto pode ser processada com Nano Banana</p>
        ) : (
          <p className="font-semibold">❌ Foto não pode ser processada</p>
        )}
      </div>

      <div className="flex gap-2">
        <button
          onClick={() => setResult(null)}
          className="flex-1 bg-gray-400 hover:bg-gray-500 text-white font-semibold py-2 px-4 rounded transition"
        >
          Voltar
        </button>
        {result.can_process && (
          <button
            onClick={onProcessClick}
            className="flex-1 bg-green-600 hover:bg-green-700 text-white font-semibold py-2 px-4 rounded transition"
          >
            Processar Foto
          </button>
        )}
      </div>
    </div>
  )
}
