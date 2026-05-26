/**
 * URL canónica do site (SEO, sitemap, robots).
 *
 * Ordem: `NEXT_PUBLIC_SITE_URL` / `SITE_URL` → `VERCEL_PROJECT_PRODUCTION_URL`
 * (domínio de produção do projeto, disponível em todos os deploys Vercel) →
 * fallback `https://registraae.com`.
 *
 * Não usa `VERCEL_URL` (*.vercel.app): em produção com domínio próprio o sitemap
 * ficaria com URLs de preview e o Google Search Console rejeita ("URL não permitido").
 *
 * Na Vercel, defina `NEXT_PUBLIC_SITE_URL=https://registraae.com` em Production
 * (e Preview, se quiser partilhas/canónicos corretos em PRs).
 */
export function isPreviewDeployment(): boolean {
  return process.env.VERCEL === "1" && process.env.VERCEL_ENV !== "production"
}

function normalizeSiteUrl(raw: string): string {
  return raw.replace(/\/+$/, "")
}

function siteUrlFromProductionHost(prodHost: string): string {
  const host = prodHost.replace(/^https?:\/\//, "").replace(/\/+$/, "")
  return `https://${host}`
}

export function getSiteUrl(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL || process.env.SITE_URL
  if (raw?.trim()) {
    return normalizeSiteUrl(raw.trim())
  }

  const prodHost = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim()
  if (prodHost) {
    return siteUrlFromProductionHost(prodHost)
  }

  if (process.env.NODE_ENV === "development") {
    return "http://localhost:3000"
  }

  return "https://registraae.com"
}
