import type { MetadataRoute } from "next"
import { getSiteUrl, isPreviewDeployment } from "@/lib/site-url"

export default function robots(): MetadataRoute.Robots {
  if (isPreviewDeployment()) {
    return {
      rules: { userAgent: "*", disallow: "/" },
    }
  }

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
        "/eventos",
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
