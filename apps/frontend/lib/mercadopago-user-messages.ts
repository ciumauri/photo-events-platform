/**
 * Respostas da API / checkout em inglês → texto simples para o cliente (toast).
 */
export function translateMercadoPagoUserMessage(raw: string): string {
  const msg = (raw || "").trim()
  if (!msg) return "Não foi possível concluir o pagamento. Tente de novo."
  const lower = msg.toLowerCase()

  if (
    lower.includes("no valid payment type") ||
    (lower.includes("payment type") && lower.includes("amount") && lower.includes("larger"))
  ) {
    return "Este valor é baixo para pagar com cartão. A partir de R$ 1,00 costuma funcionar, ou use PIX."
  }

  if (lower.includes("invalid card token") || lower.includes("card_token")) {
    return "Confira os dados do cartão e tente de novo."
  }

  if (lower.includes("unauthorized") || lower.includes("invalid credentials")) {
    return "Pagamento indisponível no momento. Tente mais tarde ou use outro método."
  }

  return msg
}
