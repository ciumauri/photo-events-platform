'use client'

import { useState } from 'react'
import { TokenDisplay } from '@/components/NanoBanana/TokenDisplay'
import { QualityChecker } from '@/components/NanoBanana/QualityChecker'
import { PhotoProcessor } from '@/components/NanoBanana/PhotoProcessor'

export default function NanoBananaPage() {
  const [selectedPhotoId, setSelectedPhotoId] = useState<string | null>(null)
  const [showProcessor, setShowProcessor] = useState(false)

  return (
    <div className="min-h-screen bg-gray-100">
      <div className="container mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-gray-900 mb-2">Nano Banana</h1>
          <p className="text-lg text-gray-600">Processe suas fotos com Inteligência Artificial</p>
        </div>

        {/* Saldo de Tokens */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-8">
          <div>
            <TokenDisplay />
          </div>

          <div className="col-span-1 md:col-span-2">
            <div className="bg-white rounded-lg shadow p-6">
              <h2 className="text-2xl font-bold mb-4">Como Funciona</h2>
              <ol className="space-y-3">
                <li className="flex items-start">
                  <span className="inline-flex items-center justify-center h-8 w-8 rounded-full bg-blue-600 text-white mr-3 flex-shrink-0">
                    1
                  </span>
                  <span>Selecione uma foto de seu álbum</span>
                </li>
                <li className="flex items-start">
                  <span className="inline-flex items-center justify-center h-8 w-8 rounded-full bg-blue-600 text-white mr-3 flex-shrink-0">
                    2
                  </span>
                  <span>Clique em "Verificar Qualidade" para validar a foto</span>
                </li>
                <li className="flex items-start">
                  <span className="inline-flex items-center justify-center h-8 w-8 rounded-full bg-blue-600 text-white mr-3 flex-shrink-0">
                    3
                  </span>
                  <span>Se passar, clique em "Processar Foto"</span>
                </li>
                <li className="flex items-start">
                  <span className="inline-flex items-center justify-center h-8 w-8 rounded-full bg-blue-600 text-white mr-3 flex-shrink-0">
                    4
                  </span>
                  <span>Sistema deduz 100 tokens e processa com IA</span>
                </li>
                <li className="flex items-start">
                  <span className="inline-flex items-center justify-center h-8 w-8 rounded-full bg-blue-600 text-white mr-3 flex-shrink-0">
                    5
                  </span>
                  <span>Baixe sua foto processada!</span>
                </li>
              </ol>
            </div>
          </div>
        </div>

        {/* Planos */}
        <div className="bg-white rounded-lg shadow p-6 mb-8">
          <h2 className="text-2xl font-bold mb-6">Nossos Planos</h2>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {[
              { name: 'Free', tokens: 50, price: 'Grátis', color: 'gray' },
              { name: 'Basic', tokens: 500, price: 'R$ 9,90/mês', color: 'blue' },
              { name: 'Pro', tokens: 2000, price: 'R$ 29,90/mês', color: 'green' },
              { name: 'Enterprise', tokens: 10000, price: 'R$ 99,90/mês', color: 'purple' },
            ].map((plan) => (
              <div
                key={plan.name}
                className={`border-2 border-${plan.color}-200 rounded-lg p-4 text-center bg-${plan.color}-50`}
              >
                <h3 className="text-lg font-bold mb-2">{plan.name}</h3>
                <p className={`text-2xl font-bold text-${plan.color}-600 mb-2`}>{plan.tokens}</p>
                <p className="text-sm text-gray-600 mb-3">tokens/mês</p>
                <p className="font-semibold text-gray-900">{plan.price}</p>
              </div>
            ))}
          </div>
          <p className="text-center text-gray-600 mt-4 text-sm">
            1 processamento = 100 tokens
          </p>
        </div>

        {/* Seção de Teste */}
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-2xl font-bold mb-6">Teste o Nano Banana</h2>

          {!selectedPhotoId ? (
            <div className="text-center">
              <p className="text-gray-600 mb-4">
                Digite o ID de uma foto para testar (você precisa ter feito upload antes)
              </p>
              <div className="flex gap-2 max-w-md mx-auto mb-4">
                <input
                  type="text"
                  placeholder="ID da foto (UUID)"
                  value={selectedPhotoId || ''}
                  onChange={(e) => setSelectedPhotoId(e.target.value)}
                  className="flex-1 p-3 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
                <button
                  onClick={() => selectedPhotoId && setSelectedPhotoId(selectedPhotoId)}
                  className="bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2 px-4 rounded transition"
                >
                  Selecionar
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {!showProcessor ? (
                <>
                  <p className="text-gray-700 mb-4">
                    Foto selecionada: <code className="bg-gray-100 px-2 py-1 rounded">{selectedPhotoId}</code>
                  </p>
                  <QualityChecker
                    photoId={selectedPhotoId}
                    onProcessClick={() => setShowProcessor(true)}
                  />
                </>
              ) : (
                <PhotoProcessor
                  photoId={selectedPhotoId}
                  onClose={() => {
                    setShowProcessor(false)
                    setSelectedPhotoId(null)
                  }}
                />
              )}
            </div>
          )}
        </div>

        {/* FAQ */}
        <div className="bg-white rounded-lg shadow p-6 mt-8">
          <h2 className="text-2xl font-bold mb-6">Perguntas Frequentes</h2>
          <div className="space-y-4">
            <div>
              <h3 className="font-bold text-gray-900 mb-2">Qual é o custo por processamento?</h3>
              <p className="text-gray-600">Cada processamento custa 100 tokens, independente do plano.</p>
            </div>
            <div>
              <h3 className="font-bold text-gray-900 mb-2">Os tokens podem ser guardados?</h3>
              <p className="text-gray-600">Não, os tokens resetam todo mês. Use-os ou perca-os!</p>
            </div>
            <div>
              <h3 className="font-bold text-gray-900 mb-2">Posso processar múltiplas fotos?</h3>
              <p className="text-gray-600">Sim! Basta ter saldo de tokens. Processe quantas quiser.</p>
            </div>
            <div>
              <h3 className="font-bold text-gray-900 mb-2">Qual é a qualidade das fotos processadas?</h3>
              <p className="text-gray-600">
                Usando Google Gemini (IA), a qualidade é excelente. Mas você tem controle total via prompt!
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
