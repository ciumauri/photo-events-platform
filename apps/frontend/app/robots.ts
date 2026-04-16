import type { MetadataRoute } from "next"
import { getSiteUrl } from "@/lib/site-url"

export default function robots(): MetadataRoute.Robots {
  const base = getSiteUrl()
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/admin",
        "/dashboard",
        "/meus-albuns",
        "/meus-eventos",
        "/minhas-fotos",
        "/partilha-fotos",
        "/login",
        "/cadastro",
        "/auth/",
        "/carrinho-planos",
        "/pagamento-planos",
      ],
    },
    sitemap: `${base}/sitemap.xml`,
  }
}
