/**
 * Testes para lib/api/admin.ts
 */
import {
  adminListUsers,
  adminGetUser,
  adminUpdateUserBlock,
  adminDeleteUser,
  adminGetStorageStats,
} from "@/lib/api/admin"

jest.mock("@/lib/api/config", () => ({
  API_BASE_URL: "http://test.api",
}))

const mockGetAccessToken = jest.fn()
jest.mock("@/lib/api/auth", () => ({
  getAccessToken: () => mockGetAccessToken(),
}))

describe("lib/api/admin", () => {
  beforeEach(() => {
    jest.clearAllMocks()
    global.fetch = jest.fn()
  })

  const adminBase = "http://test.api/api/admin"

  describe("adminListUsers", () => {
    it("lança quando não autenticado", async () => {
      mockGetAccessToken.mockReturnValue(null)
      await expect(adminListUsers({})).rejects.toThrow("Usuário não autenticado")
    })

    it("monta query e retorna AdminUsersResponse", async () => {
      mockGetAccessToken.mockReturnValue("token")
      const response = {
        items: [{ id: "u1", email: "a@b.com", role: "PHOTOGRAPHER", is_blocked: false, block_reason: null }],
        total: 1,
        skip: 0,
        limit: 20,
      }
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(response),
      })
      const result = await adminListUsers({ skip: 0, limit: 10, role: "PHOTOGRAPHER", search_email: "a@" })
      expect(result).toEqual(response)
      expect(global.fetch).toHaveBeenCalledWith(
        `${adminBase}/users?skip=0&limit=10&role=PHOTOGRAPHER&search_email=a%40`,
        expect.objectContaining({
          headers: { "Content-Type": "application/json", Authorization: "Bearer token" },
        })
      )
    })

    it("lança com detail quando não ok", async () => {
      mockGetAccessToken.mockReturnValue("token")
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: false,
        statusText: "Forbidden",
        json: () => Promise.resolve({ detail: "Acesso negado" }),
      })
      await expect(adminListUsers({})).rejects.toThrow("Acesso negado")
    })
  })

  describe("adminGetUser", () => {
    it("retorna AdminUser", async () => {
      mockGetAccessToken.mockReturnValue("token")
      const user = {
        id: "u1",
        email: "a@b.com",
        role: "PHOTOGRAPHER",
        is_blocked: false,
        block_reason: null,
        created_at: "2024-01-01",
      }
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({ ok: true, json: () => Promise.resolve(user) })
      const result = await adminGetUser("u1")
      expect(result).toEqual(user)
      expect(global.fetch).toHaveBeenCalledWith(
        `${adminBase}/users/u1`,
        expect.any(Object)
      )
    })
  })

  describe("adminUpdateUserBlock", () => {
    it("envia PATCH com is_blocked e block_reason", async () => {
      mockGetAccessToken.mockReturnValue("token")
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ id: "u1", is_blocked: true, block_reason: "Spam" }),
      })
      await adminUpdateUserBlock("u1", { is_blocked: true, block_reason: "Spam" })
      expect(global.fetch).toHaveBeenCalledWith(
        `${adminBase}/users/u1`,
        expect.objectContaining({
          method: "PATCH",
          body: JSON.stringify({ is_blocked: true, block_reason: "Spam" }),
        })
      )
    })
  })

  describe("adminDeleteUser", () => {
    it("envia DELETE e não retorna valor em sucesso", async () => {
      mockGetAccessToken.mockReturnValue("token")
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({ ok: true, json: () => Promise.resolve({}) })
      await expect(adminDeleteUser("u1")).resolves.toBeUndefined()
      expect(global.fetch).toHaveBeenCalledWith(
        `${adminBase}/users/u1`,
        expect.objectContaining({
          method: "DELETE",
          headers: { Authorization: "Bearer token" },
        })
      )
    })

    it("lança com detail quando não ok", async () => {
      mockGetAccessToken.mockReturnValue("token")
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: false,
        statusText: "Error",
        json: () => Promise.resolve({ detail: "Usuário não encontrado" }),
      })
      await expect(adminDeleteUser("u1")).rejects.toThrow("Usuário não encontrado")
    })
  })

  describe("adminGetStorageStats", () => {
    it("retorna AdminStorageStats", async () => {
      mockGetAccessToken.mockReturnValue("token")
      const stats = {
        total_users: 10,
        total_events: 5,
        total_photos: 100,
        by_photographer: [{ user_id: "p1", email: "p@t.com", slug: "p", events_count: 2, photos_count: 20 }],
      }
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({ ok: true, json: () => Promise.resolve(stats) })
      const result = await adminGetStorageStats()
      expect(result).toEqual(stats)
      expect(global.fetch).toHaveBeenCalledWith(
        `${adminBase}/storage`,
        expect.any(Object)
      )
    })
  })
})
