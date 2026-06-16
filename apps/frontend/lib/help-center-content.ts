import type { LucideIcon } from "lucide-react"
import {
  Search,
  ShoppingCart,
  Download,
  QrCode,
  XCircle,
  RotateCcw,
} from "lucide-react"

export type HelpTopicId =
  | "encontrar-foto"
  | "comprar-foto"
  | "baixar-foto"
  | "pagar-pix"
  | "cancelar-compra"
  | "reembolso"
  | "reconhecimento-facial"
  | "cadastro"
  | "login"
  | "esqueci-senha"

export interface HelpQuickTopic {
  id: HelpTopicId
  title: string
  description: string
  icon: LucideIcon
}

export interface HelpFaqItem {
  id: HelpTopicId | string
  question: string
  answer: string
}

/** Tópicos em destaque (estilo cards da central Banlek). */
export const HELP_QUICK_TOPICS: HelpQuickTopic[] = [
  {
    id: "encontrar-foto",
    title: "Como encontrar minha foto?",
    description: "Passo a passo para achar suas fotos nos álbuns.",
    icon: Search,
  },
  {
    id: "comprar-foto",
    title: "Como comprar minha foto?",
    description: "Do carrinho ao checkout em poucos passos.",
    icon: ShoppingCart,
  },
  {
    id: "baixar-foto",
    title: "Como baixar a foto que comprei?",
    description: "Download das compras confirmadas.",
    icon: Download,
  },
  {
    id: "pagar-pix",
    title: "Como pagar em Pix?",
    description: "Pague de forma simples com PIX.",
    icon: QrCode,
  },
  {
    id: "cancelar-compra",
    title: "Como cancelar uma compra?",
    description: "Rascunhos pendentes e quando é possível cancelar.",
    icon: XCircle,
  },
  {
    id: "reembolso",
    title: "Reembolso e devolução",
    description: "O que fazer após o pagamento confirmado.",
    icon: RotateCcw,
  },
]

export const HELP_FAQ_ITEMS: HelpFaqItem[] = [
  {
    id: "cadastro",
    question: "Como me cadastrar na plataforma?",
    answer:
      "Clique em Criar conta na página inicial, escolha se você é cliente ou fotógrafo, preencha nome, e-mail e senha. Confirme o e-mail se solicitado e faça login para comprar ou gerenciar álbuns.",
  },
  {
    id: "login",
    question: "Como faço login na plataforma?",
    answer:
      "Use o botão Entrar no topo do site com o e-mail e a senha cadastrados. Após o login, acesse Minhas Fotos para ver compras ou o Dashboard se for fotógrafo.",
  },
  {
    id: "esqueci-senha",
    question: "Esqueci minha senha",
    answer:
      "Na tela de login, use a opção de recuperação de senha (quando disponível) ou entre em contato pelo suporte informando o e-mail da conta. Nossa equipe orienta a redefinição com segurança.",
  },
  {
    id: "encontrar-foto",
    question: "Como encontrar minha foto?",
    answer:
      "Explore os álbuns na página inicial ou use a busca por evento, local e data. Dentro do álbum, navegue pela grelha ou use o reconhecimento facial (quando o fotógrafo disponibilizar) enviando uma selfie para localizar fotos suas.",
  },
  {
    id: "comprar-foto",
    question: "Como comprar minha foto?",
    answer:
      "Abra o álbum, selecione as fotos desejadas, adicione ao carrinho e finalize em Pagar. Você pode comprar como visitante (com e-mail) ou logado. Revise o resumo e escolha PIX ou cartão na página de pagamento.",
  },
  {
    id: "reconhecimento-facial",
    question: "Como usar o reconhecimento facial?",
    answer:
      "No álbum que oferece essa função, abra Busca facial, envie uma foto nítida do seu rosto e aguarde os resultados. As fotos encontradas podem ser adicionadas ao carrinho normalmente.",
  },
  {
    id: "baixar-foto",
    question: "Como baixo a foto que comprei?",
    answer:
      "Após a confirmação do pagamento, acesse Minhas Fotos (menu ou rodapé). Suas fotos digitais ficam disponíveis para download individual ou em lote. No telemóvel, use a opção de partilha para guardar na galeria.",
  },
  {
    id: "pagar-pix",
    question: "Como pagar em Pix?",
    answer:
      "No checkout, selecione PIX. Será exibido um QR Code ou código copia e cola. Conclua o pagamento no app do seu banco. A confirmação pode levar alguns instantes; a página atualiza automaticamente quando o pagamento for aprovado.",
  },
  {
    id: "cancelar-compra",
    question: "Como cancelar uma compra?",
    answer:
      "Compras em rascunho (ainda não pagas) podem ser canceladas em Minhas Fotos → Compras pendentes → botão Cancelar, desde que o pagamento ainda não tenha sido iniciado no gateway (PIX ou cartão). Se você já abriu o QR Code PIX ou iniciou o cartão, o cancelamento automático não está disponível: aguarde a expiração do PIX ou fale com o suporte. Compras já confirmadas (pagas) não podem ser canceladas pelo site — veja a política de reembolso abaixo.",
  },
  {
    id: "reembolso",
    question: "Posso pedir reembolso depois de pagar?",
    answer:
      "Fotos digitais ficam disponíveis logo após a confirmação do pagamento. Por se tratar de conteúdo digital entregue imediatamente, reembolsos automáticos não são oferecidos na plataforma. Em casos excepcionais — cobrança duplicada, falha técnica que impeça o download, foto incorreta comprovada ou outro problema grave — abra um chamado em Suporte com o e-mail da compra, data e descrição. Avaliamos conforme o Código de Defesa do Consumidor e nossos Termos de Uso, em até 7 dias corridos após a compra para solicitações relacionadas a defeito ou falha de entrega digital.",
  },
  {
    id: "pagamento-pendente",
    question: "Paguei mas a compra continua pendente",
    answer:
      "PIX e cartão podem levar alguns minutos para confirmar. Mantenha a página de pagamento aberta ou volte a Minhas Fotos e atualize. Se após 30 minutos o status não mudar, anote o comprovante e contate o suporte com o e-mail usado na compra.",
  },
  {
    id: "uso-comercial",
    question: "Posso usar as fotos comercialmente?",
    answer:
      "A compra concede licença de uso pessoal. Para uso comercial, impressão em grande tiragem ou cessão de direitos, entre em contato diretamente com o fotógrafo do álbum.",
  },
  {
    id: "fotografo",
    question: "Como me torno fotógrafo na plataforma?",
    answer:
      "No cadastro, escolha a opção Fotógrafo. Depois, acesse o Dashboard para criar álbuns, enviar fotos e acompanhar vendas. Planos pagos desbloqueiam recursos como IA e maior volume.",
  },
]

export const HELP_CANCELLATION_HIGHLIGHT = {
  title: "Cancelamento de compras",
  intro:
    "Entenda quando você pode cancelar sozinho e quando precisa falar com nossa equipe.",
  steps: [
    {
      title: "1. Compra ainda não paga (rascunho)",
      body: "Acesse Minhas Fotos, localize a compra em Compras pendentes e clique em Cancelar. Isso só aparece se você ainda não iniciou o pagamento (sem QR Code PIX nem cartão em andamento).",
    },
    {
      title: "2. Pagamento já iniciado",
      body: "Se você já gerou o PIX ou começou o pagamento com cartão, o botão Cancelar fica indisponível. Aguarde o PIX expirar sem pagar ou contacte suporte@registraae.com informando o e-mail da compra.",
    },
    {
      title: "3. Compra já confirmada",
      body: "Após o pagamento aprovado, as fotos ficam em Minhas Fotos para download. Cancelamento automático não se aplica. Para reembolso, veja a seção de reembolso ou abra um chamado em Suporte.",
    },
  ],
  ctaHref: "/minhas-fotos",
  ctaLabel: "Ir para Minhas Fotos",
  supportHref: "/suporte?assunto=Cancelamento%20de%20compra&categoria=cancelamento",
  supportLabel: "Falar com o suporte",
}
