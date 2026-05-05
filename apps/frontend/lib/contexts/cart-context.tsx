"use client"

import React, { createContext, useContext, useState, useEffect, ReactNode, useRef } from "react"
import { toast } from "@/lib/utils/toast"
import type { CartItem, Photo, Album } from "@/lib/types"

/** Desconto progressivo: >=2 fotos 5%, >=5 10%, >=10 20% */
export function getProgressiveDiscountPercent(count: number): number {
  if (count >= 10) return 20
  if (count >= 5) return 10
  if (count >= 2) return 5
  return 0
}

export function computeCartTotals(cart: CartItem[]): { subtotal: number; discount: number; total: number } {
  const subtotal = cart.reduce((sum, item) => sum + item.photo.price, 0)
  if (cart.length === 0) return { subtotal: 0, discount: 0, total: 0 }
  const byAlbum = new Map<string, CartItem[]>()
  for (const item of cart) {
    const list = byAlbum.get(item.album.id) ?? []
    list.push(item)
    byAlbum.set(item.album.id, list)
  }
  let total = 0
  for (const items of byAlbum.values()) {
    const groupSubtotal = items.reduce((s, i) => s + i.photo.price, 0)
    const album = items[0].album
    const pct = album?.allowProgressiveDiscount ? getProgressiveDiscountPercent(items.length) : 0
    if (pct > 0) {
      total += groupSubtotal * (1 - pct / 100)
    } else {
      total += groupSubtotal
    }
  }
  const discount = Math.round((subtotal - total) * 100) / 100
  return { subtotal, discount, total: Math.round(total * 100) / 100 }
}

interface CartContextType {
  cart: CartItem[]
  cartOpen: boolean
  setCartOpen: (open: boolean) => void
  addToCart: (photo: Photo, album: Album) => void
  removeFromCart: (photoId: string) => void
  clearCart: (options?: { silent?: boolean }) => void
  isInCart: (photoId: string) => boolean
  cartTotal: number
  cartSubtotal: number
  cartDiscount: number
  cartCount: number
}

const CartContext = createContext<CartContextType | undefined>(undefined)

const CART_STORAGE_KEY = "photo-albums-cart"

// Função para salvar carrinho no localStorage
function saveCartToStorage(cart: CartItem[]) {
  try {
    // Converter para formato serializável (remover métodos Date)
    const serializableCart = cart.map((item) => ({
      photo: {
        ...item.photo,
        purchasedAt: item.photo.purchasedAt?.toISOString(),
      },
      album: {
        ...item.album,
        date: item.album.date.toISOString(),
      },
    }))
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(serializableCart))
  } catch (error) {
    console.error("Erro ao salvar carrinho no localStorage:", error)
  }
}

// Função para carregar carrinho do localStorage
function loadCartFromStorage(): CartItem[] {
  try {
    const stored = localStorage.getItem(CART_STORAGE_KEY)
    if (!stored) return []

    const parsed = JSON.parse(stored)
    // Converter de volta para o formato correto
    return parsed.map((item: any) => ({
      photo: {
        ...item.photo,
        purchasedAt: item.photo.purchasedAt ? new Date(item.photo.purchasedAt) : undefined,
      },
      album: {
        ...item.album,
        date: new Date(item.album.date),
      },
    }))
  } catch (error) {
    console.error("Erro ao carregar carrinho do localStorage:", error)
    return []
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<CartItem[]>([])
  const [cartOpen, setCartOpen] = useState(false)
  const previousCartLengthRef = useRef<number>(0)
  const lastAddedPhotoRef = useRef<{ photoId: string; price: number; albumName: string } | null>(null)
  const lastRemovedPhotoRef = useRef<boolean>(false)
  const isInitialMountRef = useRef(true)

  // Carregar carrinho do localStorage na inicialização
  useEffect(() => {
    const savedCart = loadCartFromStorage()
    if (savedCart.length > 0) {
      setCart(savedCart)
      previousCartLengthRef.current = savedCart.length
    }
    isInitialMountRef.current = false
  }, [])

  // Salvar carrinho no localStorage sempre que mudar
  useEffect(() => {
    if (cart.length > 0) {
      saveCartToStorage(cart)
    } else {
      // Limpar localStorage se carrinho estiver vazio
      localStorage.removeItem(CART_STORAGE_KEY)
    }
  }, [cart])

  // Detectar quando uma foto é adicionada ou removida e disparar toast
  useEffect(() => {
    // Ignorar no mount inicial
    if (isInitialMountRef.current) {
      return
    }

    const previousLength = previousCartLengthRef.current
    const currentLength = cart.length

    // Se o carrinho aumentou, uma foto foi adicionada
    if (currentLength > previousLength && lastAddedPhotoRef.current) {
      const { photoId, price, albumName } = lastAddedPhotoRef.current
      
      // Verificar se a foto realmente está no carrinho
      if (cart.some((item) => item.photo.id === photoId)) {
        toast.success("Foto adicionada ao carrinho", {
          description: `R$ ${price.toFixed(2)} · ${albumName}`,
          duration: 8000,
          position: "bottom-left",
          action: {
            label: "Ver carrinho",
            onClick: () => setCartOpen(true),
          },
        })
      }
      
      // Limpar referência
      lastAddedPhotoRef.current = null
    }
    
    // Se o carrinho diminuiu, uma foto foi removida
    if (currentLength < previousLength && lastRemovedPhotoRef.current) {
      toast.success("Foto removida do carrinho", {
        description: "A foto foi removida com sucesso.",
      })
      
      // Limpar referência
      lastRemovedPhotoRef.current = false
    }
    
    // Atualizar referência do tamanho anterior
    previousCartLengthRef.current = cart.length
  }, [cart])

  const addToCart = (photo: Photo, album: Album) => {
    setCart((currentCart) => {
      // O checkout atual processa um álbum por vez (preço/itens dependem do álbum).
      // Para evitar que itens "sumam" no pagamento, bloqueamos misturar álbuns no mesmo carrinho.
      const existingAlbumId = currentCart[0]?.album?.id
      if (existingAlbumId && existingAlbumId !== album.id) {
        toast.info("Carrinho por álbum", {
          description: "Finalize a compra do álbum atual ou limpe o carrinho para comprar de outro álbum.",
          duration: 9000,
          action: {
            label: "Limpar e adicionar",
            onClick: () => {
              setCart([{ photo, album }])
              setCartOpen(true)
            },
          },
        })
        return currentCart
      }

      // Verificar se a foto já está no carrinho
      if (currentCart.some((item) => item.photo.id === photo.id)) {
        toast.info("Foto já está no carrinho", {
          description: "Esta foto já foi adicionada anteriormente.",
        })
        return currentCart
      }
      
      // Salvar referência da foto adicionada para o toast
      lastAddedPhotoRef.current = {
        photoId: photo.id,
        price: photo.price,
        albumName: album.name,
      }
      
      return [...currentCart, { photo, album }]
    })
  }

  const removeFromCart = (photoId: string) => {
    setCart((currentCart) => {
      const item = currentCart.find((item) => item.photo.id === photoId)
      if (item) {
        // Marcar que uma foto foi removida para o toast
        lastRemovedPhotoRef.current = true
      }
      return currentCart.filter((item) => item.photo.id !== photoId)
    })
  }

  const clearCart = (options?: { silent?: boolean }) => {
    setCart([])
    localStorage.removeItem(CART_STORAGE_KEY)
    if (!options?.silent) {
      toast.info("Carrinho limpo", {
        description: "Todas as fotos foram removidas do carrinho.",
      })
    }
  }

  const isInCart = (photoId: string) => {
    return cart.some((item) => item.photo.id === photoId)
  }

  const { subtotal: cartSubtotal, discount: cartDiscount, total: cartTotal } = computeCartTotals(cart)
  const cartCount = cart.length

  return (
    <CartContext.Provider
      value={{
        cart,
        cartOpen,
        setCartOpen,
        addToCart,
        removeFromCart,
        clearCart,
        isInCart,
        cartTotal,
        cartSubtotal,
        cartDiscount,
        cartCount,
      }}
    >
      {children}
    </CartContext.Provider>
  )
}

export function useCart() {
  const context = useContext(CartContext)
  if (context === undefined) {
    throw new Error("useCart deve ser usado dentro de um CartProvider")
  }
  return context
}
