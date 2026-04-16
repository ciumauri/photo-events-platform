/**
 * URL canónica do site (SEO, sitemap, robots).
 *
 * Ordem: `NEXT_PUBLIC_SITE_URL` / `SITE_URL` → em produção na Vercel,
 * `VERCEL_PROJECT_PRODUCTION_URL` (domínio de produção do projeto) →
 * `VERCEL_URL` (host deste deploy, ex. preview `*.vercel.app`).
 *
 * Para o sitemap em **preview** listar o domínio público, defina também
 * `NEXT_PUBLIC_SITE_URL` nesse ambiente na Vercel.
 */
export function getSiteUrl(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL || process.env.SITE_URL
  if (raw?.trim()) {
    return raw.replace(/\/+$/, "")
  }
  const prodHost = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim()
  if (process.env.VERCEL === "1" && process.env.VERCEL_ENV === "production" && prodHost) {
    const host = prodHost.replace(/^https?:\/\//, "").replace(/\/+$/, "")
    return `https://${host}`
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
