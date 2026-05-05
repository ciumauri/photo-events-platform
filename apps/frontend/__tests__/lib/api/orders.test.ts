/**
 * Testes para lib/api/orders.ts
 */
import { createOrder, createGuestOrder, getOrder, type OrderCreate, type GuestOrderCreate } from "@/lib/api/orders"

jest.mock("@/lib/api/config", () => ({
  API_BASE_URL: "http://test.api",
}))

describe("lib/api/orders", () => {
  const originalFetch = global.fetch
  const originalGetItem = Storage.prototype.getItem

  beforeEach(() => {
    jest.clearAllMocks()
    global.fetch = jest.fn()
    Storage.prototype.getItem = jest.fn((key: string) =>
      key === "access_token" ? "token-123" : null
    ) as jest.Mock
  })

  afterAll(() => {
    global.fetch = originalFetch
    Storage.prototype.getItem = originalGetItem
  })

  describe("createOrder", () => {
    it("lança quando não há token", async () => {
      ;(Storage.prototype.getItem as jest.Mock).mockReturnValue(null)
      await expect(
        createOrder({
          album_id: "a1",
          items: [{ photo_id: "p1", price: 2 }],
          payment_method: "pix",
        })
      ).rejects.toThrow("Usuário não autenticado")
      expect(global.fetch).not.toHaveBeenCalled()
    })

    it("envia POST e retorna OrderResponse", async () => {
      const orderResponse = {
        id: "ord-1",
        album_id: "a1",
        total_amount: 10,
        status: "PENDING",
        created_at: "2024-01-01T00:00:00Z",
        items: [{ id: "i1", photo_id: "p1", price: 5 }],
      }
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({ ok: true, json: () => Promise.resolve(orderResponse) })
      const data: OrderCreate = {
        album_id: "a1",
        items: [{ photo_id: "p1", price: 5 }],
        payment_method: "pix",
      }
      const result = await createOrder(data)
      expect(result).toEqual(orderResponse)
      expect(global.fetch).toHaveBeenCalledWith(
        "http://test.api/api/orders/",
        expect.objectContaining({
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: "Bearer token-123" },
          body: JSON.stringify(data),
        })
      )
    })

    it("lança com detail do backend quando não ok", async () => {
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: false,
        json: () => Promise.resolve({ detail: "Álbum não encontrado" }),
      })
      await expect(
        createOrder({
          album_id: "a1",
          items: [{ photo_id: "p1", price: 1 }],
          payment_method: "pix",
        })
      ).rejects.toThrow("Álbum não encontrado")
    })
  })

  describe("createGuestOrder", () => {
    it("não envia Authorization e retorna OrderResponse", async () => {
      const orderResponse = {
        id: "ord-2",
        customer_email: "guest@test.com",
        album_id: "a1",
        total_amount: 20,
        status: "PENDING",
        created_at: "2024-01-01T00:00:00Z",
        items: [],
      }
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({ ok: true, json: () => Promise.resolve(orderResponse) })
      const data: GuestOrderCreate = {
        album_id: "a1",
        customer_email: "guest@test.com",
        customer_name: "Guest",
        items: [{ photo_id: "p1", price: 10 }],
        payment_method: "card",
      }
      const result = await createGuestOrder(data)
      expect(result).toEqual(orderResponse)
      expect(global.fetch).toHaveBeenCalledWith(
        "http://test.api/api/orders/guest",
        expect.objectContaining({
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        })
      )
    })

    it("lança com detail quando não ok", async () => {
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: false,
        json: () => Promise.resolve({ detail: "Email inválido" }),
      })
      await expect(
        createGuestOrder({
          album_id: "a1",
          customer_email: "x",
          items: [],
          payment_method: "pix",
        })
      ).rejects.toThrow("Email inválido")
    })
  })

  describe("getOrder", () => {
    it("envia Authorization quando há token e retorna pedido", async () => {
      const order = {
        id: "ord-1",
        album_id: "a1",
        total_amount: 10,
        status: "PAID",
        created_at: "2024-01-01T00:00:00Z",
        items: [],
      }
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({ ok: true, json: () => Promise.resolve(order) })
      const result = await getOrder("ord-1")
      expect(result).toEqual(order)
      expect(global.fetch).toHaveBeenCalledWith(
        "http://test.api/api/orders/ord-1",
        expect.objectContaining({
          method: "GET",
          headers: { "Content-Type": "application/json", Authorization: "Bearer token-123" },
        })
      )
    })

    it("não envia Authorization quando não há token", async () => {
      ;(Storage.prototype.getItem as jest.Mock).mockReturnValue(null)
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ id: "ord-1", status: "PENDING", items: [] }),
      })
      await getOrder("ord-1")
      const call = (global.fetch as jest.Mock).mock.calls[0][1]
      expect(call.headers).not.toHaveProperty("Authorization")
    })

    it("lança com detail quando não ok", async () => {
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: false,
        json: () => Promise.resolve({ detail: "Pedido não encontrado" }),
      })
      await expect(getOrder("ord-x")).rejects.toThrow("Pedido não encontrado")
    })
  })
})
