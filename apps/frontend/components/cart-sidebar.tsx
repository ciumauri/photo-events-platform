"use client"

import Image from "next/image"
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetFooter } from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { ScrollArea } from "@/components/ui/scroll-area"
import { ShoppingCart, Trash2, CreditCard } from "lucide-react"
import type { CartItem } from "@/lib/types"
import { computeCartTotals } from "@/lib/contexts/cart-context"
import { shouldUseUnoptimizedImage } from "@/lib/utils"
import { useMemo } from "react"

interface CartSidebarProps {
  isOpen: boolean
  onClose: () => void
  items: CartItem[]
  onRemoveItem: (photoId: string) => void
  onCheckout: () => void
}

export function CartSidebar({ isOpen, onClose, items, onRemoveItem, onCheckout }: CartSidebarProps) {
  const { subtotal, discount, total } = computeCartTotals(items)
  const groups = useMemo(() => {
    const byAlbum = new Map<
      string,
      { albumName: string; albumId: string; photographerName: string; items: CartItem[]; subtotal: number }
    >()
    for (const it of items) {
      const key = it.album.id
      const g = byAlbum.get(key) ?? {
        albumName: it.album.name,
        albumId: it.album.id,
        photographerName: it.album.photographerName || "",
        items: [],
        subtotal: 0,
      }
      g.items.push(it)
      g.subtotal += it.photo.price
      byAlbum.set(key, g)
    }
    return Array.from(byAlbum.values())
  }, [items])

  return (
    <Sheet open={isOpen} onOpenChange={onClose}>
      <SheetContent className="flex w-full min-h-0 flex-col overflow-hidden border-border bg-card sm:max-w-md">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            <ShoppingCart className="h-5 w-5" />
            Carrinho ({items.length})
          </SheetTitle>
        </SheetHeader>

        {items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
            <div className="rounded-full bg-secondary p-4">
              <ShoppingCart className="h-8 w-8 text-muted-foreground" />
            </div>
            <div>
              <p className="font-medium">Carrinho vazio</p>
              <p className="text-sm text-muted-foreground">
                Adicione fotos ao carrinho para continuar
              </p>
            </div>
          </div>
        ) : (
          <>
            <ScrollArea className="flex-1">
              <div className="space-y-6 px-1 py-4 pr-2">
                {groups.map((g) => (
                  <div key={g.albumId} className="space-y-3">
                    <div className="flex items-baseline justify-between gap-3 px-1">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">{g.albumName}</p>
                        {g.photographerName ? (
                          <p className="truncate text-xs text-muted-foreground">por {g.photographerName}</p>
                        ) : null}
                        <p className="text-xs text-muted-foreground">
                          {g.items.length} foto{g.items.length !== 1 ? "s" : ""}
                        </p>
                      </div>
                      <p className="shrink-0 text-xs font-medium text-muted-foreground">
                        Subtotal: R$ {g.subtotal.toFixed(2)}
                      </p>
                    </div>

                    <div className="space-y-4">
                      {g.items.map((item) => (
                        <div
                          key={item.photo.id}
                          className="grid grid-cols-[64px_1fr_2.5rem] gap-3 rounded-lg border border-border bg-secondary/50 p-3"
                        >
                          <div className="relative col-span-1 h-16 w-16 overflow-hidden rounded-md">
                            <Image
                              src={item.photo.thumbnailUrl || "/placeholder.svg"}
                              alt="Foto"
                              fill
                              className="object-cover object-top"
                              sizes="64px"
                              unoptimized={shouldUseUnoptimizedImage(item.photo.thumbnailUrl || "")}
                            />
                          </div>
                          <div className="col-span-1 min-w-0">
                            <p className="truncate text-sm text-muted-foreground">
                              Foto #{item.photo.id}
                            </p>
                            <p className="mt-1 font-medium text-brand">R$ {item.photo.price.toFixed(2)}</p>
                          </div>
                          <div className="col-span-1 flex items-start justify-end">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-muted-foreground hover:text-destructive"
                              onClick={() => onRemoveItem(item.photo.id)}
                              aria-label="Remover do carrinho"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>

            <div className="mt-auto space-y-4">
              <Separator />
              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Subtotal</span>
                  <span>R$ {subtotal.toFixed(2)}</span>
                </div>
                {discount > 0 && (
                  <div className="flex items-center justify-between text-sm text-green-600 dark:text-green-400">
                    <span>Desconto progressivo</span>
                    <span>- R$ {discount.toFixed(2)}</span>
                  </div>
                )}
                <div className="flex items-center justify-between">
                  <span className="font-medium">Total</span>
                  <span className="text-lg font-semibold text-brand">R$ {total.toFixed(2)}</span>
                </div>
              </div>
              <SheetFooter className="flex-col gap-2 sm:flex-col">
                <Button className="w-full" size="lg" onClick={onCheckout}>
                  <CreditCard className="mr-2 h-4 w-4" />
                  Finalizar Compra
                </Button>
                <Button variant="outline" className="w-full bg-transparent" onClick={onClose}>
                  Continuar Comprando
                </Button>
              </SheetFooter>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}
