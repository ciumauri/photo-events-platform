/**
 * URL canónica do site (SEO, sitemap, robots).
 * Defina NEXT_PUBLIC_SITE_URL em produção (ex.: https://registraae.com).
 */
export function getSiteUrl(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL || process.env.SITE_URL
  if (raw?.trim()) {
    return raw.replace(/\/+$/, "")
  }
  const vercel = process.env.VERCEL_URL
  if (vercel?.trim()) {
    return `https://${vercel.replace(/\/+$/, "")}`
  }
  if (process.env.NODE_ENV === "development") {
    return "http://localhost:3000"
  }
  return "https://registraae.com"
}
