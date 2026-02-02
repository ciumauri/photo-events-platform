'use client'

import { useState } from 'react'
import { processPhoto } from '@/lib/api/nano-banana'
import { Loader2, CheckCircle } from 'lucide-react'

interface PhotoProcessorProps {
  photoId: string
  onSuccess?: (result: any) => void
  onClose?: () => void
}

export function PhotoProcessor({ photoId, onSuccess, onClose }: PhotoProcessorProps) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<any>(null)

  async function handleProcess() {
    try {
      setLoading(true)
      setError(null)
      const processResult = await processPhoto(photoId)
      setResult(processResult)
      onSuccess?.(processResult)
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  if (result) {
    return (
      <div className="bg-white rounded-lg shadow p-6 max-w-md">
        <div className="flex items-center gap-2 mb-4">
          <CheckCircle className="h-6 w-6 text-green-600" />
          <h3 className="text-lg font-bold text-green-600">Foto Processada!</h3>
        </div>

        <p className="text-gray-600 text-sm mb-4">
          A foto foi melhorada com sucesso e está pronta para uso.
        </p>

        <div className="flex gap-2">
          <button
            onClick={onClose}
            className="flex-1 bg-gray-400 hover:bg-gray-500 text-white font-semibold py-2 px-4 rounded transition"
          >
            Fechar
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="bg-white rounded-lg shadow p-6 max-w-md">
      <h3 className="text-lg font-bold mb-4">Processar Foto com IA</h3>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded p-3 text-red-700 mb-4">
          {error}
        </div>
      )}

      <p className="text-gray-600 text-sm mb-6">
        A foto será melhorada automaticamente com ajustes de iluminação, cores e contraste.
      </p>

      <div className="flex gap-2">
        <button
          onClick={onClose}
          className="flex-1 bg-gray-400 hover:bg-gray-500 text-white font-semibold py-2 px-4 rounded transition"
          disabled={loading}
        >
          Cancelar
        </button>
        <button
          onClick={handleProcess}
          disabled={loading}
          className="flex-1 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white font-semibold py-2 px-4 rounded transition flex items-center justify-center gap-2"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Processando...
            </>
          ) : (
            'Processar'
          )}
        </button>
      </div>
    </div>
  )
}
