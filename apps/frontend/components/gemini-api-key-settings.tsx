"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Alert, AlertDescription } from "@/components/ui/alert"
import {
  DialogRoot as Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { toast } from "@/lib/utils/toast"
import { useGeminiApiKey } from "@/lib/hooks/use-gemini-api-key"
import {
  Key,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ExternalLink,
  Eye,
  EyeOff,
  Trash2,
  Sparkles,
  Info,
} from "lucide-react"
import { Separator } from "@/components/ui/separator"

interface GeminiApiKeySettingsProps {
  onApiKeySaved?: () => void // Callback quando API Key é salva
}

export function GeminiApiKeySettings({ onApiKeySaved }: GeminiApiKeySettingsProps = {}) {
  const [isOpen, setIsOpen] = useState(false)
  const [apiKey, setApiKey] = useState("")
  const [showApiKey, setShowApiKey] = useState(false)
  const [isValidating, setIsValidating] = useState(false)
  
  const {
    hasApiKey,
    isChecking,
    isLoading,
    error: hookError,
    checkStatus,
    saveApiKey,
    removeApiKey,
    validateApiKey,
  } = useGeminiApiKey()

  // Verificar status da API Key ao abrir o modal
  useEffect(() => {
    if (isOpen) {
      checkStatus()
    }
  }, [isOpen, checkStatus])

  const handleSave = async () => {
    if (!apiKey.trim() || apiKey.trim().length < 10) {
      toast.error("API Key inválida", {
        description: "A chave deve ter pelo menos 10 caracteres.",
      })
      return
    }

    setIsValidating(true)
    try {
      // Validar antes de salvar
      const isValid = await validateApiKey(apiKey.trim())
      if (!isValid) {
        setIsValidating(false)
        return
      }

      // Salvar se válida
      const success = await saveApiKey(apiKey.trim())
      if (success) {
        setApiKey("")
        setIsOpen(false)
        // Chamar callback se fornecido
        if (onApiKeySaved) {
          onApiKeySaved()
        }
      }
    } finally {
      setIsValidating(false)
    }
  }

  const handleDelete = async () => {
    if (
      !confirm(
        "Tem certeza que deseja remover sua API Key? O sistema voltará a usar a API Key do sistema (se configurada)."
      )
    ) {
      return
    }

    await removeApiKey()
  }

  return (
    <>
      <Button 
        variant="outline" 
        className="gap-2"
        onClick={() => setIsOpen(true)}
      >
        <Key className="h-4 w-4" />
        Configurar API Key do Gemini
      </Button>
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-purple-500" />
            Configurar API Key do Google Gemini (BYOK)
          </DialogTitle>
          <DialogDescription>
            Use sua própria API Key do Google Gemini para não gastar a cota do
            sistema. A chave é criptografada e armazenada com segurança.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          {/* Status atual */}
          {isChecking ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              Verificando status...
            </div>
          ) : hasApiKey ? (
            <Alert className="bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800">
              <CheckCircle2 className="h-4 w-4 text-green-600 dark:text-green-400" />
              <AlertDescription className="text-green-800 dark:text-green-200">
                <div className="flex items-center justify-between">
                  <span>✅ API Key cadastrada e ativa</span>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleDelete}
                    disabled={isLoading || isValidating}
                    className="text-red-600 hover:text-red-700 hover:bg-red-50 dark:text-red-400 dark:hover:text-red-300"
                  >
                    <Trash2 className="h-4 w-4 mr-1" />
                    Remover
                  </Button>
                </div>
              </AlertDescription>
            </Alert>
          ) : (
            <Alert variant="default">
              <Info className="h-4 w-4" />
              <AlertDescription>
                Nenhuma API Key cadastrada. Configure uma para usar sua própria
                cota do Google Gemini.
              </AlertDescription>
            </Alert>
          )}

          {/* Tutorial */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">📝 Como obter sua API Key</CardTitle>
              <CardDescription>
                Siga estes passos para obter sua chave gratuita do Google AI
                Studio
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <ol className="space-y-3 list-decimal list-inside text-sm">
                <li>
                  Acesse o{" "}
                  <a
                    href="https://aistudio.google.com/apikey"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary hover:underline inline-flex items-center gap-1"
                  >
                    Google AI Studio
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </li>
                <li>Faça login com sua conta Google</li>
                <li>Clique no botão azul "Create API key"</li>
                <li>
                  Escolha um projeto (ou crie um novo na hora)
                </li>
                <li>Copie a chave gerada e cole no campo abaixo</li>
              </ol>
              <div className="rounded-lg bg-purple-50 dark:bg-purple-900/20 p-3 border border-purple-200 dark:border-purple-800">
                <p className="text-xs text-purple-900 dark:text-purple-100">
                  💡 <strong>Dica:</strong> O Google oferece uma cota gratuita
                  generosa, então você provavelmente não vai pagar nada para
                  usar o app!
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Formulário */}
          {!hasApiKey && (
            <>
              <Separator />
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="api-key">Sua API Key do Google Gemini</Label>
                  <div className="relative">
                    <Input
                      id="api-key"
                      type={showApiKey ? "text" : "password"}
                      placeholder="Cole sua API Key aqui..."
                      value={apiKey}
                      onChange={(e) => setApiKey(e.target.value)}
                      disabled={isLoading || isValidating}
                      className="pr-10"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="absolute right-0 top-0 h-full px-3"
                      onClick={() => setShowApiKey(!showApiKey)}
                    >
                      {showApiKey ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </Button>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Sua API Key é criptografada antes de ser armazenada. Nunca
                    compartilhe sua chave com ninguém.
                  </p>
                </div>

                {hookError && (
                  <Alert variant="destructive">
                    <AlertCircle className="h-4 w-4" />
                    <AlertDescription>{hookError}</AlertDescription>
                  </Alert>
                )}

                <div className="flex gap-2">
                  <Button
                    onClick={handleSave}
                    disabled={isLoading || isValidating || !apiKey.trim()}
                    className="flex-1"
                  >
                    {isLoading || isValidating ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        {isValidating ? "Validando..." : "Salvando..."}
                      </>
                    ) : (
                      <>
                        <Key className="mr-2 h-4 w-4" />
                        Salvar API Key
                      </>
                    )}
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => setIsOpen(false)}
                    disabled={isLoading || isValidating}
                  >
                    Cancelar
                  </Button>
                </div>
              </div>
            </>
          )}
        </div>
      </DialogContent>
      </Dialog>
    </>
  )
}
