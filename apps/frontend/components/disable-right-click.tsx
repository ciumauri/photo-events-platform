"use client"

import { useEffect } from "react"

/**
 * Componente que desabilita o botão direito do mouse e outras proteções básicas
 * IMPORTANTE: Isso não impede roubo real, apenas desencoraja usuários leigos
 */
export function DisableRightClick() {
  useEffect(() => {
    // Desabilitar botão direito
    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault()
      return false
    }

    // Desabilitar atalhos de teclado comuns para salvar/imprimir/devtools
    const handleKeyDown = (e: KeyboardEvent) => {
      // Desabilitar F12 (DevTools), Ctrl+Shift+I, Ctrl+Shift+J, Ctrl+U, Print Screen
      if (
        e.key === "F12" ||
        e.key === "PrintScreen" ||
        (e.ctrlKey && e.shiftKey && (e.key === "I" || e.key === "J" || e.key === "C")) ||
        (e.ctrlKey && e.key === "u") ||
        (e.ctrlKey && e.key === "s") ||
        (e.ctrlKey && e.key === "p") ||
        (e.ctrlKey && e.shiftKey && e.key === "P")
      ) {
        e.preventDefault()
        return false
      }
    }

    // Desabilitar seleção de texto (exceto em inputs)
    const handleSelectStart = (e: Event) => {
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
      if (target.tagName === "IMG" || target.closest("img")) {
        e.preventDefault()
        return false
      }
    }

    // Bloquear print screen (tentativa básica)
    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === "PrintScreen") {
        // Limpar clipboard após print screen
        navigator.clipboard.writeText("").catch(() => {})
      }
    }

    // Bloquear cópia via clipboard
    const handleCopy = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement
      if (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable) {
        return true
      }
      e.preventDefault()
      e.clipboardData?.setData("text/plain", "")
      return false
    }

    // Bloquear captura de tela (tentativa básica via CSS)
    // Adicionar classe ao body para aplicar estilos de proteção
    document.body.classList.add("image-protected")

    // Adicionar event listeners
    document.addEventListener("contextmenu", handleContextMenu)
    document.addEventListener("keydown", handleKeyDown)
    document.addEventListener("keyup", handleKeyUp)
    document.addEventListener("selectstart", handleSelectStart)
    document.addEventListener("dragstart", handleDragStart)
    document.addEventListener("copy", handleCopy)

    // Cleanup
    return () => {
      document.body.classList.remove("image-protected")
      document.removeEventListener("contextmenu", handleContextMenu)
      document.removeEventListener("keydown", handleKeyDown)
      document.removeEventListener("keyup", handleKeyUp)
      document.removeEventListener("selectstart", handleSelectStart)
      document.removeEventListener("dragstart", handleDragStart)
      document.removeEventListener("copy", handleCopy)
    }
  }, [])

  return null
}
