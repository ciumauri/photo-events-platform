"use client"

import { useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Separator } from "@/components/ui/separator"
import { CreditCard, QrCode, Copy, Check, Loader2 } from "lucide-react"

interface PaymentMethodsProps {
  total: number
  onPaymentComplete: () => void
  isProcessing?: boolean
}

export function PaymentMethods({ total, onPaymentComplete, isProcessing: externalIsProcessing = false }: PaymentMethodsProps) {
  const [method, setMethod] = useState<"pix" | "card">("pix")
  const [isProcessing, setIsProcessing] = useState(false)
  const [pixCopied, setPixCopied] = useState(false)
  
  const isProcessingPayment = externalIsProcessing || isProcessing

  const mockPixCode = "00020126580014br.gov.bcb.pix0136a1b2c3d4-e5f6-7890-abcd-ef1234567890"

  const handleCopyPix = () => {
    navigator.clipboard.writeText(mockPixCode)
    setPixCopied(true)
    setTimeout(() => setPixCopied(false), 2000)
  }

  const handleCardPayment = async () => {
    setIsProcessing(true)
    try {
      // Simulate payment processing
      await new Promise((resolve) => setTimeout(resolve, 2000))
      await onPaymentComplete()
    } finally {
      setIsProcessing(false)
    }
  }
  
  const handlePixPayment = async () => {
    setIsProcessing(true)
    try {
      // Simular confirmação de PIX (em produção, isso seria verificado via webhook)
      await new Promise((resolve) => setTimeout(resolve, 2000))
      await onPaymentComplete()
    } finally {
      setIsProcessing(false)
    }
  }

  return (
    <div className="space-y-6">
      <Card className="border-border bg-card">
        <CardHeader>
          <CardTitle>Forma de Pagamento</CardTitle>
          <CardDescription>Escolha como deseja pagar</CardDescription>
        </CardHeader>
        <CardContent>
          <RadioGroup
            value={method}
            onValueChange={(v) => setMethod(v as "pix" | "card")}
            className="grid gap-4 sm:grid-cols-2"
          >
            <div>
              <RadioGroupItem value="pix" id="pix" className="peer sr-only" />
              <Label
                htmlFor="pix"
                className="flex cursor-pointer flex-col items-center justify-between rounded-lg border-2 border-border bg-secondary/50 p-4 transition-colors hover:bg-secondary peer-data-[state=checked]:border-purple-500 peer-data-[state=checked]:bg-purple-500/10"
              >
                <QrCode className="mb-3 h-8 w-8 text-purple-500" />
                <span className="font-medium">PIX</span>
                <span className="text-xs text-muted-foreground">Aprovacao instantanea</span>
              </Label>
            </div>
            <div>
              <RadioGroupItem value="card" id="card" className="peer sr-only" />
              <Label
                htmlFor="card"
                className="flex cursor-pointer flex-col items-center justify-between rounded-lg border-2 border-border bg-secondary/50 p-4 transition-colors hover:bg-secondary peer-data-[state=checked]:border-purple-500 peer-data-[state=checked]:bg-purple-500/10"
              >
                <CreditCard className="mb-3 h-8 w-8 text-purple-500" />
                <span className="font-medium">Cartao</span>
                <span className="text-xs text-muted-foreground">Credito ou debito</span>
              </Label>
            </div>
          </RadioGroup>
        </CardContent>
      </Card>

      {method === "pix" ? (
        <Card className="border-border bg-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <QrCode className="h-5 w-5 text-purple-500" />
              Pagamento via PIX
            </CardTitle>
            <CardDescription>
              Escaneie o QR Code ou copie o codigo para pagar
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="mx-auto flex aspect-square w-48 items-center justify-center rounded-lg bg-foreground p-4">
              <div className="grid h-full w-full grid-cols-8 gap-0.5">
                {Array.from({ length: 64 }).map((_, i) => (
                  <div
                    key={i}
                    className={`aspect-square ${Math.random() > 0.5 ? "bg-background" : "bg-foreground"}`}
                  />
                ))}
              </div>
            </div>
            <div className="space-y-2">
              <Label>Codigo PIX Copia e Cola</Label>
              <div className="flex gap-2">
                <Input value={mockPixCode} readOnly className="bg-secondary font-mono text-xs" />
                <Button variant="outline" size="icon" onClick={handleCopyPix}>
                  {pixCopied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                </Button>
              </div>
            </div>
            <Separator />
            <Button 
              className="w-full" 
              size="lg" 
              onClick={handlePixPayment} 
              disabled={isProcessingPayment}
            >
              {isProcessingPayment ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Processando...
                </>
              ) : (
                `Confirmar Pagamento PIX - R$ ${total.toFixed(2)}`
              )}
            </Button>
            <div className="rounded-lg bg-secondary/50 p-4">
              <p className="text-sm text-muted-foreground">
                Apos o pagamento, suas fotos serao liberadas automaticamente. O tempo de
                confirmacao do PIX e de alguns segundos.
              </p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card className="border-border bg-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CreditCard className="h-5 w-5 text-purple-500" />
              Pagamento com Cartao
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="card-number">Numero do Cartao</Label>
              <Input id="card-number" placeholder="0000 0000 0000 0000" className="bg-secondary" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="expiry">Validade</Label>
                <Input id="expiry" placeholder="MM/AA" className="bg-secondary" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="cvv">CVV</Label>
                <Input id="cvv" placeholder="123" className="bg-secondary" />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="name">Nome no Cartao</Label>
              <Input id="name" placeholder="Como esta no cartao" className="bg-secondary" />
            </div>
            <Separator />
            <Button className="w-full" size="lg" onClick={handleCardPayment} disabled={isProcessingPayment}>
              {isProcessingPayment ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Processando...
                </>
              ) : (
                `Pagar R$ ${total.toFixed(2)}`
              )}
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
