"use client"

import { useEffect } from "react"

/**
 * Reexecuta o callback quando o usuário volta à aba/janela (ex.: após aprovação em outro dispositivo).
 */
export function useRefreshOnVisible(onRefresh: () => void | Promise<void>, enabled = true) {
  useEffect(() => {
    if (!enabled || typeof document === "undefined") return

    const refresh = () => {
      if (document.visibilityState === "visible") {
        void onRefresh()
      }
    }

    document.addEventListener("visibilitychange", refresh)
    window.addEventListener("focus", refresh)
    return () => {
      document.removeEventListener("visibilitychange", refresh)
      window.removeEventListener("focus", refresh)
    }
  }, [onRefresh, enabled])
}
