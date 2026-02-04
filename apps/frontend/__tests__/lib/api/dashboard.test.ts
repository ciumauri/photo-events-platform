/**
 * Testes para lib/api/dashboard.ts
 */
import { fetchDashboardStats, fetchDashboardWallet } from "@/lib/api/dashboard"

jest.mock("@/lib/api/config", () => ({
  API_BASE_URL: "http://test.api",
  API_ENDPOINTS: {
    dashboardStats: "/api/dashboard/stats",
    dashboardWallet: "/api/dashboard/wallet",
  },
}))

const mockGetAccessToken = jest.fn()
jest.mock("@/lib/api/auth", () => ({
  getAccessToken: () => mockGetAccessToken(),
}))

describe("lib/api/dashboard", () => {
  beforeEach(() => {
    jest.clearAllMocks()
    global.fetch = jest.fn()
  })

  describe("fetchDashboardStats", () => {
    it("lança quando não autenticado", async () => {
      mockGetAccessToken.mockReturnValue(null)
      await expect(fetchDashboardStats()).rejects.toThrow("Não autenticado")
      expect(global.fetch).not.toHaveBeenCalled()
    })

    it("retorna stats mapeados quando ok", async () => {
      mockGetAccessToken.mockReturnValue("token")
      const dto = {
        total_albums: 5,
        total_photos: 100,
        total_sales: 10,
        total_revenue: "250.00",
        pending_withdrawal: "50.00",
        recent_sales: [
          {
            id: "s1",
            album_name: "Álbum 1",
            amount: "25.00",
            date: "2024-06-01T12:00:00Z",
            customer_name: "Cliente",
          },
        ],
      }
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(dto),
      })
      const result = await fetchDashboardStats()
      expect(result.totalAlbums).toBe(5)
      expect(result.totalPhotos).toBe(100)
      expect(result.totalSales).toBe(10)
      expect(result.totalRevenue).toBe(250)
      expect(result.pendingWithdrawal).toBe(50)
      expect(result.recentSales).toHaveLength(1)
      expect(result.recentSales[0].albumName).toBe("Álbum 1")
      expect(result.recentSales[0].amount).toBe(25)
      expect(result.recentSales[0].customerName).toBe("Cliente")
      expect(global.fetch).toHaveBeenCalledWith(
        "http://test.api/api/dashboard/stats",
        expect.objectContaining({
          method: "GET",
          headers: { "Content-Type": "application/json", Authorization: "Bearer token" },
        })
      )
    })

    it("lança com mensagem do backend quando não ok", async () => {
      mockGetAccessToken.mockReturnValue("token")
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: false,
        statusText: "Forbidden",
        json: () => Promise.resolve({ detail: "Acesso negado" }),
      })
      await expect(fetchDashboardStats()).rejects.toThrow("Acesso negado")
    })
  })

  describe("fetchDashboardWallet", () => {
    it("lança quando não autenticado", async () => {
      mockGetAccessToken.mockReturnValue(null)
      await expect(fetchDashboardWallet()).rejects.toThrow("Não autenticado")
    })

    it("retorna wallet mapeada quando ok", async () => {
      mockGetAccessToken.mockReturnValue("token")
      const dto = {
        photographer_id: "p1",
        total_balance: "1000.00",
        available_balance: "800.00",
        pending_balance: "200.00",
        albums: [
          {
            album_id: "a1",
            album_name: "Álbum",
            total_sales: "500.00",
            pending_amount: "100.00",
            available_amount: "400.00",
            withdrawn_amount: "100.00",
          },
        ],
      }
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(dto),
      })
      const result = await fetchDashboardWallet()
      expect(result.photographerId).toBe("p1")
      expect(result.totalBalance).toBe(1000)
      expect(result.availableBalance).toBe(800)
      expect(result.pendingBalance).toBe(200)
      expect(result.albums).toHaveLength(1)
      expect(result.albums[0].albumName).toBe("Álbum")
      expect(result.albums[0].totalSales).toBe(500)
      expect(result.albums[0].withdrawnAmount).toBe(100)
    })

    it("lança com detail quando response não ok", async () => {
      mockGetAccessToken.mockReturnValue("token")
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: false,
        json: () => Promise.resolve({ detail: "Wallet não encontrada" }),
      })
      await expect(fetchDashboardWallet()).rejects.toThrow("Wallet não encontrada")
    })
  })
})
