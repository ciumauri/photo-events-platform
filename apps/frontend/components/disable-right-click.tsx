"use client"

import { useEffect } from "react"

/**
 * Componente que desabilita o botão direito do mouse em todo o site
 */
export function DisableRightClick() {
  useEffect(() => {
    // Desabilitar botão direito
    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault()
      return false
    }

    // Desabilitar atalhos de teclado comuns para salvar/imprimir
    const handleKeyDown = (e: KeyboardEvent) => {
      // Desabilitar F12 (DevTools), Ctrl+Shift+I, Ctrl+Shift+J, Ctrl+U
      if (
        e.key === "F12" ||
        (e.ctrlKey && e.shiftKey && (e.key === "I" || e.key === "J")) ||
        (e.ctrlKey && e.key === "u")
      ) {
        e.preventDefault()
        return false
      }
    }

    // Desabilitar seleção de texto (opcional, mas ajuda a proteger conteúdo)
    const handleSelectStart = (e: Event) => {
      // Permitir seleção em inputs e textareas
      const target = e.target as HTMLElement
      if (
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.isContentEditable
      ) {
        return true
      }
      e.preventDefault()
      return false
    }

    // Desabilitar arrastar imagens
    const handleDragStart = (e: DragEvent) => {
      const target = e.target as HTMLElement
      if (target.tagName === "IMG") {
        e.preventDefault()
        return false
      }
    }

    // Adicionar event listeners
    document.addEventListener("contextmenu", handleContextMenu)
    document.addEventListener("keydown", handleKeyDown)
    document.addEventListener("selectstart", handleSelectStart)
    document.addEventListener("dragstart", handleDragStart)

    // Cleanup
    return () => {
      document.removeEventListener("contextmenu", handleContextMenu)
      document.removeEventListener("keydown", handleKeyDown)
      document.removeEventListener("selectstart", handleSelectStart)
      document.removeEventListener("dragstart", handleDragStart)
    }
  }, [])

  return null
}
