/**
 * Navegação full-page (testável via jest.mock).
 */
export function navigateToCheckout(albumId: string, itemsParam: string): void {
  if (typeof window === "undefined") return
  // O checkout resolve o carrinho local (persistido), e separa por álbum.
  // Mantemos a assinatura por compatibilidade com testes/uso existente.
  void albumId
  void itemsParam
  window.location.href = "/pagamento"
}

export function navigateToHome(): void {
  if (typeof window === "undefined") return
  window.location.href = "/"
}
