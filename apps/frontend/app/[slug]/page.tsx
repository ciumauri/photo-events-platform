"use client"

import { useParams } from "next/navigation"
import { PhotographerSlugPage } from "@/components/photographer-slug-page"

/**
 * Página do fotógrafo por nick (slug): registraae.com/bolota, etc.
 * Só fotógrafos têm página com eventos/álbuns.
 */
export default function PhotographerBySlugPage() {
  const params = useParams()
  const slug = typeof params?.slug === "string" ? params.slug : ""
  return <PhotographerSlugPage slug={slug} />
}
