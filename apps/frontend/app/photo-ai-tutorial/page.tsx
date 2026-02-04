"use client"

import { useState } from "react"
import Link from "next/link"
import { Header } from "@/components/header"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import {
  ChevronDown,
  ChevronUp,
  Sparkles,
  ImageIcon,
  CheckCircle,
  AlertCircle,
  Zap,
  ArrowRight,
} from "lucide-react"

export default function PhotoAITutorialPage() {
  const [expandedStep, setExpandedStep] = useState<number | null>(0)

  const steps = [
    {
      number: 1,
      title: "Acesse Seus Álbuns",
      description: "Vá para 'Meus Álbuns' no menu",
      details:
        "Você deve estar logado como FOTÓGRAFO. Procure no menu principal por 'Meus Álbuns'. Este link só aparece para fotógrafos.",
      icon: <ImageIcon className="h-6 w-6" />,
    },
    {
      number: 2,
      title: "Abra o Álbum",
      description: "Clique no álbum que quer melhorar",
      details:
        "Selecione o álbum com as fotos que você quer processar com IA. Você verá todas as fotos do álbum em uma grade.",
      icon: <ImageIcon className="h-6 w-6" />,
    },
    {
      number: 3,
      title: "Clique na Foto",
      description: "Abra a modal de visualização",
      details:
        "Clique em qualquer foto para abrir o visualizador em tela cheia. Você verá a foto grande e os botões de ação na barra inferior.",
      icon: <ImageIcon className="h-6 w-6" />,
    },
    {
      number: 4,
      title: 'Clique em "Melhorar com IA"',
      description: "Botão roxo com ✨ no canto inferior direito",
      details:
        "Este botão só aparece para você (o dono do álbum). Ao clicar, abre um modal onde você pode selecionar várias fotos para processar em batch.",
      icon: <Sparkles className="h-6 w-6 text-purple-500" />,
    },
    {
      number: 5,
      title: "Selecione as Fotos",
      description: "Escolha quais fotos processar",
      details:
        "No modal que abre, você vê todas as fotos do álbum em miniaturas. Clique nas fotos que deseja melhorar com IA. Use 'Selecionar Todas' para escolher todas de uma vez.",
      icon: <CheckCircle className="h-6 w-6 text-blue-500" />,
    },
    {
      number: 6,
      title: "Inicie o Processamento",
      description: "Clique em 'Melhorar [X] Fotos'",
      details:
        "O botão mostra quantas fotos você selecionou. Ao clicar, a IA iniciará o processamento automático de todas as fotos selecionadas com melhora de iluminação, cores e contraste.",
      icon: <Zap className="h-6 w-6 text-yellow-500" />,
    },
    {
      number: 7,
      title: "Pronto! ✨",
      description: "Suas fotos foram melhoradas",
      details:
        "As fotos processadas estão prontas para venda. O sistema ajustou iluminação, cores e contraste automaticamente. Você pode ver as fotos melhoradas no seu álbum.",
      icon: <CheckCircle className="h-6 w-6 text-green-500" />,
    },
  ]

  return (
    <>
      <Header />
      <main className="min-h-screen bg-gradient-to-b from-background to-muted/20">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
          <div className="text-center mb-12">
            <div className="flex items-center justify-center gap-2 mb-4">
              <Sparkles className="h-8 w-8 text-purple-500" />
              <h1 className="text-4xl font-bold">Melhorar com IA</h1>
              <Sparkles className="h-8 w-8 text-purple-500" />
            </div>
            <p className="text-xl text-muted-foreground mb-2">Melhore suas fotos com IA em poucos cliques</p>
            <Badge className="bg-purple-500 text-white">Para Fotógrafos</Badge>
          </div>

          <Card className="mb-8 border-blue-200 bg-blue-50">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-blue-900">
                <AlertCircle className="h-5 w-5" />
                O que é Melhorar com IA?
              </CardTitle>
            </CardHeader>
            <CardContent className="text-blue-900">
              <p className="mb-3">
                Melhorar com IA é um recurso que <strong>melhora suas fotos automaticamente usando IA</strong> (Hugging Face ou processamento local). Ajusta:
              </p>
              <ul className="space-y-2 ml-4">
                <li className="flex items-start gap-2">
                  <CheckCircle className="h-5 w-5 text-green-600 flex-shrink-0 mt-0.5" />
                  <span>
                    <strong>Iluminação:</strong> Corrige fotos escuras ou muito claras
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle className="h-5 w-5 text-green-600 flex-shrink-0 mt-0.5" />
                  <span>
                    <strong>Cores:</strong> Intensifica e equilibra as cores
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle className="h-5 w-5 text-green-600 flex-shrink-0 mt-0.5" />
                  <span>
                    <strong>Contraste:</strong> Melhora a definição da imagem
                  </span>
                </li>
              </ul>
              <p className="mt-3 text-sm">
                ℹ️ Disponível nos <strong>planos Pro e Pro Plus</strong>. No plano Free o recurso não está incluído.
              </p>
            </CardContent>
          </Card>

          <Card className="mb-8 border-purple-200 bg-purple-50 dark:bg-purple-950/30 dark:border-purple-800">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-purple-900 dark:text-purple-100">
                <Sparkles className="h-5 w-5 text-purple-500" />
                Quer usar a IA? Escolha um plano
              </CardTitle>
              <CardDescription className="text-purple-800 dark:text-purple-200">
                Planos Pro e Pro Plus incluem tratamento e melhoria de fotos com IA. Veja preços e assine.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Link href="/planos">
                <Button size="lg" className="bg-purple-500 text-white hover:bg-purple-600 w-full sm:w-auto">
                  Ver planos e preços
                  <ArrowRight className="ml-2 h-5 w-5" />
                </Button>
              </Link>
            </CardContent>
          </Card>

          <div className="space-y-3 mb-12">
            <h2 className="text-2xl font-bold mb-6">Passo a Passo</h2>
            {steps.map((step) => (
              <Card
                key={step.number}
                className="cursor-pointer transition-all hover:shadow-md"
                onClick={() =>
                  setExpandedStep(expandedStep === step.number - 1 ? null : step.number - 1)
                }
              >
                <div className="p-4 sm:p-6 flex items-start gap-4">
                  <div className="flex-shrink-0 mt-1">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-purple-500 text-white font-bold">
                      {step.number}
                    </div>
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      {step.icon}
                      <h3 className="text-lg font-semibold">{step.title}</h3>
                    </div>
                    <p className="text-sm text-muted-foreground">{step.description}</p>

                    {expandedStep === step.number - 1 && (
                      <div className="mt-4 pt-4 border-t border-border">
                        <p className="text-sm leading-relaxed">{step.details}</p>
                      </div>
                    )}
                  </div>

                  <div className="flex-shrink-0">
                    {expandedStep === step.number - 1 ? (
                      <ChevronUp className="h-5 w-5 text-muted-foreground" />
                    ) : (
                      <ChevronDown className="h-5 w-5 text-muted-foreground" />
                    )}
                  </div>
                </div>
              </Card>
            ))}
          </div>

          <Card className="mb-8 border-green-200 bg-green-50">
            <CardHeader>
              <CardTitle className="text-green-900">Limite Mensal de Fotos</CardTitle>
            </CardHeader>
            <CardContent className="text-green-900">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="text-center">
                  <p className="text-3xl font-bold text-green-600 mb-1">0</p>
                  <p className="text-sm">Plano Free</p>
                </div>
                <div className="text-center border-l border-r border-green-300">
                  <p className="text-3xl font-bold text-green-600 mb-1">500</p>
                  <p className="text-sm">Plano Pro</p>
                </div>
                <div className="text-center">
                  <p className="text-3xl font-bold text-green-600 mb-1">2.000</p>
                  <p className="text-sm">Plano Pro Plus</p>
                </div>
              </div>
              <p className="text-sm mt-4">
                O limite reseta no dia 1º de cada mês. Use com sabedoria! 📊
              </p>
            </CardContent>
          </Card>

          <Card className="mb-8">
            <CardHeader>
              <CardTitle>💡 Dicas Importantes</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex gap-3">
                <CheckCircle className="h-5 w-5 text-blue-500 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-sm mb-1">Processe em Batch</p>
                  <p className="text-sm text-muted-foreground">
                    Selecione várias fotos de uma vez para processar mais rápido
                  </p>
                </div>
              </div>
              <div className="flex gap-3">
                <CheckCircle className="h-5 w-5 text-blue-500 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-sm mb-1">Fotos Originais Preservadas</p>
                  <p className="text-sm text-muted-foreground">
                    As fotos originais não são deletadas, você terá as versões processadas
                  </p>
                </div>
              </div>
              <div className="flex gap-3">
                <CheckCircle className="h-5 w-5 text-blue-500 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-sm mb-1">Incluído no plano</p>
                  <p className="text-sm text-muted-foreground">
                    Nos planos Pro e Pro Plus, Melhorar com IA está incluído na assinatura
                  </p>
                </div>
              </div>
              <div className="flex gap-3">
                <CheckCircle className="h-5 w-5 text-blue-500 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-sm mb-1">Fotos Melhores = Mais Vendas</p>
                  <p className="text-sm text-muted-foreground">
                    Fotos bem iluminadas e com cores vibrantes vendem mais! 📈
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="text-center space-y-6">
            <h2 className="text-2xl font-bold mb-4">Pronto para começar?</h2>
            <div className="flex flex-col sm:flex-row gap-3 justify-center items-center">
              <Link href="/planos">
                <Button size="lg" variant="outline" className="border-purple-500 text-purple-600 hover:bg-purple-500 hover:text-white">
                  Ver planos e assinar
                </Button>
              </Link>
              <Link href="/meus-albuns">
                <Button size="lg" className="bg-purple-500 text-white hover:bg-purple-600">
                  <Sparkles className="mr-2 h-5 w-5" />
                  Ir para Meus Álbuns
                  <ArrowRight className="ml-2 h-5 w-5" />
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </main>
    </>
  )
}
