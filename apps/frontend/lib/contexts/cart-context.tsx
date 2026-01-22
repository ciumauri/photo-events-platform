"use client"

import React, { createContext, useContext, useState, useEffect, ReactNode } from "react"
import type { CartItem, Photo, Event } from "@/lib/types"

interface CartContextType {
  cart: CartItem[]
  cartOpen: boolean
  setCartOpen: (open: boolean) => void
  addToCart: (photo: Photo, event: Event) => void
  removeFromCart: (photoId: string) => void
  clearCart: () => void
  isInCart: (photoId: string) => boolean
  cartTotal: number
  cartCount: number
}

const CartContext = createContext<CartContextType | undefined>(undefined)

const CART_STORAGE_KEY = "photo-events-cart"

// Função para salvar carrinho no localStorage
function saveCartToStorage(cart: CartItem[]) {
  try {
    // Converter para formato serializável (remover métodos Date)
    const serializableCart = cart.map((item) => ({
      photo: {
        ...item.photo,
        purchasedAt: item.photo.purchasedAt?.toISOString(),
      },
      event: {
        ...item.event,
        date: item.event.date.toISOString(),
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
      event: {
        ...item.event,
        date: new Date(item.event.date),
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

  // Carregar carrinho do localStorage na inicialização
  useEffect(() => {
    const savedCart = loadCartFromStorage()
    if (savedCart.length > 0) {
      setCart(savedCart)
    }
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

  const addToCart = (photo: Photo, event: Event) => {
    setCart((currentCart) => {
      // Verificar se a foto já está no carrinho
      if (currentCart.some((item) => item.photo.id === photo.id)) {
        return currentCart
      }
      return [...currentCart, { photo, event }]
    })
  }

  const removeFromCart = (photoId: string) => {
    setCart((currentCart) => currentCart.filter((item) => item.photo.id !== photoId))
  }

  const clearCart = () => {
    setCart([])
    localStorage.removeItem(CART_STORAGE_KEY)
  }

  const isInCart = (photoId: string) => {
    return cart.some((item) => item.photo.id === photoId)
  }

  const cartTotal = cart.reduce((sum, item) => sum + item.photo.price, 0)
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
