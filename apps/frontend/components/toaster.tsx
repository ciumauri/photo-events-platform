"use client"

import { Toaster as SonnerToaster } from "sonner"

/**
 * Componente Toaster padronizado
 * Wrapper do Sonner que pode ser facilmente substituído por outra biblioteca
 */
export function Toaster() {
  return (
    <SonnerToaster
      position="top-right"
      richColors
      duration={1000}
      closeButton
      expand={false}
      visibleToasts={5}
      toastOptions={{
        classNames: {
          toast:
            "group toast group-[.toaster]:bg-background group-[.toaster]:text-foreground group-[.toaster]:border-border group-[.toaster]:shadow-lg",
          description: "group-[.toast]:text-muted-foreground",
          actionButton:
            "group-[.toast]:bg-primary group-[.toast]:text-primary-foreground",
          cancelButton:
            "group-[.toast]:bg-muted group-[.toast]:text-muted-foreground",
        },
      }}
    />
  )
}
