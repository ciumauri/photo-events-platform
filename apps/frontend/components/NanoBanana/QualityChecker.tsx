/**
 * Componente para verificar qualidade de foto antes de processar
 */

import { useState } from 'react'
import { adminCheckPhotoQuality } from '@/lib/api/nano-banana'

interface QualityCheckerProps {
  photoId: string
  onQualityCheck?: (result: any) => void
  autoCheck?: boolean
}

export function QualityChecker({ 
  photoId, 
  onQualityCheck,
  autoCheck = false 
}: QualityCheckerProps) {
  const [result, setResult] = useState<any>(null)
  const [loading, setLoading] = useState(autoCheck)
  const [error, setError] = useState<string | null>(null)

  const checkQuality = async () => {
    try {
      setLoading(true)
      setError(null)
      const data = await adminCheckPhotoQuality(photoId)
      setResult(data)
      onQualityCheck?.(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao verificar qualidade')
    } finally {
      setLoading(false)
    }
  }

  // Auto-check ao montar
  if (autoCheck && !result && !error && !loading) {
    checkQuality()
  }

  if (loading) {
    return (
      <div className="bg-gray-50 rounded-lg p-4 border border-gray-200">
        <div className="flex items-center gap-2">
          <div className="animate-spin">⚙️</div>
          <span>Verificando qualidade da foto...</span>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="bg-red-50 rounded-lg p-4 border border-red-200">
        <p className="text-red-700 text-sm mb-2">Erro ao verificar qualidade: {error}</p>
        <button
          onClick={checkQuality}
          className="text-red-600 hover:text-red-800 text-sm underline"
        >
          Tentar novamente
        </button>
      </div>
    )
  }

  if (!result) {
    return (
      <div className="text-center py-4">
        <button
          onClick={checkQuality}
          className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
        >
          Verificar Qualidade
        </button>
      </div>
    )
  }

  // Renderizar resultado
  const statusIcon = result.passed ? '✅' : '⚠️'
  const statusColor = result.passed ? 'green' : 'yellow'

  return (
    <div className={`rounded-lg p-4 border border-${statusColor}-200 bg-${statusColor}-50`}>
      <div className="flex items-center gap-2 mb-3">
        <span className="text-2xl">{statusIcon}</span>
        <h3 className="font-semibold">
          {result.passed ? 'Foto em bom estado' : 'Problemas detectados'}
        </h3>
      </div>

      {result.issues && result.issues.length > 0 && (
        <div className="mb-3 space-y-2">
          {result.issues.map((issue: any, idx: number) => (
            <div key={idx} className={`text-sm p-2 rounded bg-${statusColor}-100`}>
              <div className="flex justify-between">
                <span className="font-semibold capitalize">{issue.type}</span>
                <span className="text-xs uppercase opacity-75">{issue.severity}</span>
              </div>
              <p className="text-sm mt-1">{issue.message}</p>
              {issue.score && (
                <p className="text-xs opacity-75 mt-1">Score: {issue.score.toFixed(1)}</p>
              )}
            </div>
          ))}
        </div>
      )}

      {result.recommendation && (
        <div className="p-2 rounded bg-blue-100 text-blue-900 text-sm">
          💡 {result.recommendation}
        </div>
      )}

      <div className="mt-3 text-sm opacity-75">
        <p>Pode processar com Nano Banana: {result.can_process ? '✅ Sim' : '❌ Não'}</p>
      </div>

      <button
        onClick={checkQuality}
        className="mt-3 text-sm text-blue-600 hover:text-blue-800 underline"
      >
        Verificar novamente
      </button>
    </div>
  )
}
