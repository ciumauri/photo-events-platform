'use client'

import { useState } from 'react'
import { adminProcessPhoto } from '@/lib/api/nano-banana'

interface PhotoProcessorProps {
  photoId: string
  onSuccess?: (result: any) => void
  onClose?: () => void
}

export function PhotoProcessor({ photoId, onSuccess, onClose }: PhotoProcessorProps) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<any>(null)

  const [formData, setFormData] = useState({
    prompt: 'Melhorar iluminação e cores',
    style: 'professional',
  })

  async function handleProcess() {
    try {
      setLoading(true)
      setError(null)
      const processResult = await adminProcessPhoto(photoId, formData.prompt, {
        style: formData.style,
      })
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
        <h3 className="text-lg font-bold mb-4 text-green-600">✅ Foto Processada com Sucesso!</h3>

        <div className="space-y-3 mb-6">
          <div>
            <p className="text-gray-600 text-sm mb-1">Foto Processada</p>
            <img
              src={result.processed_photo_url}
              alt="Processada"
              className="w-full rounded border"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="bg-blue-50 p-3 rounded">
              <p className="text-sm text-gray-600">Tokens Usados</p>
              <p className="text-lg font-bold text-blue-600">{result.tokens_used}</p>
            </div>
            <div className="bg-green-50 p-3 rounded">
              <p className="text-sm text-gray-600">Tokens Restantes</p>
              <p className="text-lg font-bold text-green-600">{result.tokens_remaining}</p>
            </div>
          </div>

          <div className="text-gray-600 text-sm">
            Processamento em {result.processing_time_ms}ms
          </div>
        </div>

        <div className="flex gap-2">
          <button
            onClick={onClose}
            className="flex-1 bg-gray-400 hover:bg-gray-500 text-white font-semibold py-2 px-4 rounded transition"
          >
            Fechar
          </button>
          <button
            onClick={() => window.open(result.processed_photo_url, '_blank')}
            className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2 px-4 rounded transition"
          >
            Baixar
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="bg-white rounded-lg shadow p-6 max-w-md">
      <h3 className="text-lg font-bold mb-4">Processar Foto com IA</h3>

      {error && <div className="bg-red-50 border border-red-200 rounded p-3 text-red-700 mb-4">{error}</div>}

      <div className="space-y-4 mb-6">
        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-2">
            O que você quer fazer?
          </label>
          <textarea
            value={formData.prompt}
            onChange={(e) => setFormData({ ...formData, prompt: e.target.value })}
            placeholder="Ex: Melhorar iluminação, aumentar contraste..."
            className="w-full p-3 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-600"
            rows={3}
          />
        </div>

        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-2">
            Estilo (opcional)
          </label>
          <select
            value={formData.style}
            onChange={(e) => setFormData({ ...formData, style: e.target.value })}
            className="w-full p-3 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            <option value="professional">Profissional</option>
            <option value="artistic">Artístico</option>
            <option value="natural">Natural</option>
            <option value="vintage">Vintage</option>
            <option value="cinematic">Cinemático</option>
          </select>
        </div>
      </div>

      <div className="flex gap-2">
        <button
          onClick={onClose}
          className="flex-1 bg-gray-400 hover:bg-gray-500 text-white font-semibold py-2 px-4 rounded transition"
        >
          Cancelar
        </button>
        <button
          onClick={handleProcess}
          disabled={loading}
          className="flex-1 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white font-semibold py-2 px-4 rounded transition"
        >
          {loading ? 'Processando...' : 'Processar (100 tokens)'}
        </button>
      </div>
    </div>
  )
}
