"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"

export default function MeusEventosRedirectPage() {
  const router = useRouter()
  useEffect(() => {
    router.replace("/meus-albuns")
  }, [router])
  return null
}
