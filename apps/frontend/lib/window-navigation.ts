/**
 * Navegação full-page (testável via jest.mock).
 */
export function navigateToCheckout(albumId: string, itemsParam: string): void {
  if (typeof window === "undefined") return
  window.location.href = `/pagamento?album=${albumId}&items=${itemsParam}`
}

export function navigateToHome(): void {
  if (typeof window === "undefined") return
  window.location.href = "/"
}
