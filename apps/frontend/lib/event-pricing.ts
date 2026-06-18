export interface EventPricingFields {
  allowFreeDownload: boolean
  pricePerPhoto?: number | null
  pricePerPhotoMax?: number | null
}

function formatPriceBrl(value: number): string {
  return value.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

/** Rótulo de preço para cards de evento (estilo Banlek). */
export function eventPriceLabel(event: EventPricingFields): string | null {
  if (event.allowFreeDownload) return "Download gratuito"
  if (event.pricePerPhoto != null && Number.isFinite(event.pricePerPhoto)) {
    const formatted = formatPriceBrl(event.pricePerPhoto)
    if (
      event.pricePerPhotoMax != null &&
      Number.isFinite(event.pricePerPhotoMax) &&
      event.pricePerPhotoMax !== event.pricePerPhoto
    ) {
      return `A partir de R$ ${formatted} por foto vendida`
    }
    return `R$ ${formatted} por foto vendida`
  }
  return null
}
