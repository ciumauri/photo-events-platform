/**
 * Testes para lib/contexts/cart-context.tsx
 */
import React from "react"
import { render, screen, act } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import {
  getProgressiveDiscountPercent,
  computeCartTotals,
  CartProvider,
  useCart,
} from "@/lib/contexts/cart-context"
import type { CartItem, Photo, Album } from "@/lib/types"

jest.mock("@/lib/utils/toast", () => ({
  toast: {
    success: jest.fn(),
    info: jest.fn(),
    error: jest.fn(),
    warning: jest.fn(),
  },
}))

describe("cart-context", () => {
  describe("getProgressiveDiscountPercent", () => {
    it("retorna 0 para 0 ou 1 foto", () => {
      expect(getProgressiveDiscountPercent(0)).toBe(0)
      expect(getProgressiveDiscountPercent(1)).toBe(0)
    })
    it("retorna 5 para 2 a 4 fotos", () => {
      expect(getProgressiveDiscountPercent(2)).toBe(5)
      expect(getProgressiveDiscountPercent(4)).toBe(5)
    })
    it("retorna 10 para 5 a 9 fotos", () => {
      expect(getProgressiveDiscountPercent(5)).toBe(10)
      expect(getProgressiveDiscountPercent(9)).toBe(10)
    })
    it("retorna 20 para 10 ou mais", () => {
      expect(getProgressiveDiscountPercent(10)).toBe(20)
      expect(getProgressiveDiscountPercent(100)).toBe(20)
    })
  })

  describe("computeCartTotals", () => {
    const makePhoto = (id: string, price: number): Photo =>
      ({ id, albumId: "a1", thumbnailUrl: "", price, isPurchased: false })
    const makeAlbum = (id: string, allowProgressive = false): Album =>
      ({
        id,
        name: "Álbum",
        date: new Date(),
        location: "",
        coverImage: "",
        photographerId: "",
        photographerName: "",
        photographerSlug: "",
        totalPhotos: 0,
        pricePerPhoto: 10,
        category: "festas",
        categoryGroup: "festas",
        allowProgressiveDiscount: allowProgressive,
      })

    it("retorna zeros para carrinho vazio", () => {
      expect(computeCartTotals([])).toEqual({ subtotal: 0, discount: 0, total: 0 })
    })

    it("calcula subtotal e total sem desconto quando allowProgressiveDiscount false", () => {
      const cart: CartItem[] = [
        { photo: makePhoto("p1", 10), album: makeAlbum("a1", false) },
        { photo: makePhoto("p2", 20), album: makeAlbum("a1", false) },
      ]
      const result = computeCartTotals(cart)
      expect(result.subtotal).toBe(30)
      expect(result.discount).toBe(0)
      expect(result.total).toBe(30)
    })

    it("aplica 5% por álbum quando 2 fotos do mesmo álbum com allowProgressiveDiscount", () => {
      const cart: CartItem[] = [
        { photo: makePhoto("p1", 100), album: makeAlbum("a1", true) },
        { photo: makePhoto("p2", 100), album: makeAlbum("a1", true) },
      ]
      const result = computeCartTotals(cart)
      expect(result.subtotal).toBe(200)
      expect(result.total).toBe(190) // 5% de 200
      expect(result.discount).toBe(10)
    })

    it("agrupa por álbum e aplica desconto só nos itens do mesmo álbum", () => {
      const cart: CartItem[] = [
        { photo: makePhoto("p1", 100), album: makeAlbum("a1", true) },
        { photo: makePhoto("p2", 100), album: makeAlbum("a1", true) },
        { photo: makePhoto("p3", 50), album: makeAlbum("a2", false) },
      ]
      const result = computeCartTotals(cart)
      expect(result.subtotal).toBe(250)
      // a1: 200 - 5% = 190, a2: 50
      expect(result.total).toBe(240)
      expect(result.discount).toBe(10)
    })
  })

  describe("CartProvider e useCart", () => {
    function TestConsumer() {
      const cart = useCart()
      return (
        <div>
          <span data-testid="count">{cart.cartCount}</span>
          <span data-testid="total">{cart.cartTotal}</span>
          <button onClick={() => cart.addToCart(
            { id: "p1", albumId: "a1", thumbnailUrl: "", price: 10, isPurchased: false },
            {
              id: "a1",
              name: "Álbum",
              date: new Date(),
              location: "",
              coverImage: "",
              photographerId: "",
              photographerName: "",
              photographerSlug: "",
              totalPhotos: 0,
              pricePerPhoto: 10,
              category: "festas",
              categoryGroup: "festas",
            }
          )}>
            Adicionar
          </button>
          <button onClick={() => cart.removeFromCart("p1")}>Remover</button>
          <button onClick={() => cart.clearCart()}>Limpar</button>
          <span data-testid="in-cart">{cart.isInCart("p1") ? "yes" : "no"}</span>
        </div>
      )
    }

    it("fornece carrinho vazio inicialmente", () => {
      render(
        <CartProvider>
          <TestConsumer />
        </CartProvider>
      )
      expect(screen.getByTestId("count")).toHaveTextContent("0")
      expect(screen.getByTestId("total")).toHaveTextContent("0")
      expect(screen.getByTestId("in-cart")).toHaveTextContent("no")
    })

    it("addToCart adiciona item e atualiza totais", async () => {
      const user = userEvent.setup()
      render(
        <CartProvider>
          <TestConsumer />
        </CartProvider>
      )
      await act(async () => {
        await user.click(screen.getByText("Adicionar"))
      })
      expect(screen.getByTestId("count")).toHaveTextContent("1")
      expect(screen.getByTestId("total")).toHaveTextContent("10")
      expect(screen.getByTestId("in-cart")).toHaveTextContent("yes")
    })

    it("removeFromCart remove item", async () => {
      const user = userEvent.setup()
      render(
        <CartProvider>
          <TestConsumer />
        </CartProvider>
      )
      await act(async () => {
        await user.click(screen.getByText("Adicionar"))
      })
      expect(screen.getByTestId("count")).toHaveTextContent("1")
      await act(async () => {
        await user.click(screen.getByText("Remover"))
      })
      expect(screen.getByTestId("count")).toHaveTextContent("0")
      expect(screen.getByTestId("in-cart")).toHaveTextContent("no")
    })

    it("clearCart esvazia carrinho", async () => {
      const user = userEvent.setup()
      render(
        <CartProvider>
          <TestConsumer />
        </CartProvider>
      )
      await act(async () => {
        await user.click(screen.getByText("Adicionar"))
      })
      await act(async () => {
        await user.click(screen.getByText("Limpar"))
      })
      expect(screen.getByTestId("count")).toHaveTextContent("0")
    })

    it("useCart lança fora de CartProvider", () => {
      const ConsoleSpy = jest.spyOn(console, "error").mockImplementation(() => {})
      expect(() => render(<TestConsumer />)).toThrow("useCart deve ser usado dentro de um CartProvider")
      ConsoleSpy.mockRestore()
    })
  })
})
