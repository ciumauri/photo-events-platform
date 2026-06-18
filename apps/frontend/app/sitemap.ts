import type { MetadataRoute } from "next"
import { getApiBaseUrlFromEnv } from "@/lib/api/config"
import { getSiteUrl, isPreviewDeployment } from "@/lib/site-url"

type ChangeFrequency = NonNullable<MetadataRoute.Sitemap[number]["changeFrequency"]>

/** Rotas estáticas públicas (sem dados dinâmicos). */
const STATIC_PATHS: Array<{ path: string; changeFrequency: ChangeFrequency; priority: number }> = [
  { path: "", changeFrequency: "daily", priority: 1 },
  { path: "/planos", changeFrequency: "weekly", priority: 0.85 },
  { path: "/suporte", changeFrequency: "monthly", priority: 0.6 },
  { path: "/central-de-ajuda", changeFrequency: "monthly", priority: 0.6 },
  { path: "/quem-somos", changeFrequency: "monthly", priority: 0.55 },
  { path: "/parceiros", changeFrequency: "monthly", priority: 0.55 },
  { path: "/privacidade", changeFrequency: "yearly", priority: 0.4 },
  { path: "/termos", changeFrequency: "yearly", priority: 0.4 },
  { path: "/photo-ai-tutorial", changeFrequency: "monthly", priority: 0.55 },
  { path: "/cadastro", changeFrequency: "monthly", priority: 0.5 },
  { path: "/login", changeFrequency: "monthly", priority: 0.5 },
  { path: "/pagamento", changeFrequency: "monthly", priority: 0.45 },
]

type ApiAlbumRow = {
  id?: string
  photographer_slug?: string | null
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Deploy preview: sitemap com URLs de outro host gera "URL não permitido" no GSC.
  if (isPreviewDeployment()) {
    return []
  }

  const base = getSiteUrl()
  const now = new Date()

  const staticEntries: MetadataRoute.Sitemap = STATIC_PATHS.map(({ path, changeFrequency, priority }) => ({
    url: path ? `${base}${path}` : `${base}/`,
    lastModified: now,
    changeFrequency,
    priority,
  }))

  const api = getApiBaseUrlFromEnv(process.env, undefined)
  const albumIds: string[] = []
  const photographerSlugs = new Set<string>()

  try {
    let skip = 0
    const limit = 100
    for (let page = 0; page < 50; page += 1) {
      const res = await fetch(`${api}/api/albums/?skip=${skip}&limit=${limit}`, {
        next: { revalidate: 3600 },
        headers: { Accept: "application/json" },
      })
      if (!res.ok) break
      const data = (await res.json()) as ApiAlbumRow[]
      if (!Array.isArray(data) || data.length === 0) break
      for (const row of data) {
        if (row.id) albumIds.push(String(row.id))
        const slug = row.photographer_slug?.trim()
        if (slug) photographerSlugs.add(slug)
      }
      if (data.length < limit) break
      skip += limit
    }
  } catch {
    return staticEntries
  }

  const albumEntries: MetadataRoute.Sitemap = albumIds.map((id) => ({
    url: `${base}/album/${id}`,
    lastModified: now,
    changeFrequency: "weekly" as const,
    priority: 0.75,
  }))

  const RESERVED = new Set(
    [
      "",
      "albuns",
      "quem-somos",
      "parceiros",
      "planos",
      "suporte",
      "privacidade",
      "termos",
      "photo-ai-tutorial",
      "cadastro",
      "login",
      "pagamento",
      "admin",
      "dashboard",
      "meus-albuns",
      "meus-eventos",
      "eventos",
      "minhas-fotos",
      "carrinho-planos",
      "pagamento-planos",
      "fotografo",
      "album",
      "auth",
    ].map((s) => s.toLowerCase()),
  )

  const slugEntries: MetadataRoute.Sitemap = [...photographerSlugs]
    .filter((s) => s.length > 0 && !RESERVED.has(s.toLowerCase()))
    .map((slug) => ({
      url: `${base}/${encodeURIComponent(slug)}`,
      lastModified: now,
      changeFrequency: "weekly" as const,
      priority: 0.65,
    }))

  return [...staticEntries, ...albumEntries, ...slugEntries]
}
