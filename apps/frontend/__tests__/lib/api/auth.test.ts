/**
 * Testes para lib/api/auth.ts
 */
import {
  AuthError,
  register,
  login,
  logout,
  getAccessToken,
  getStoredUser,
  isAuthenticated,
  getCurrentUser,
  updateMySlug,
  saveGeminiApiKey,
  getGeminiApiKeyStatus,
  deleteGeminiApiKey,
  type RegisterData,
  type LoginData,
} from "@/lib/api/auth"

jest.mock("@/lib/api/config", () => ({
  API_BASE_URL: "http://test.api",
}))

describe("lib/api/auth", () => {
  const originalFetch = global.fetch

  beforeEach(() => {
    jest.clearAllMocks()
    global.fetch = jest.fn()
    if (typeof window !== "undefined") window.localStorage.clear()
  })

  afterAll(() => {
    global.fetch = originalFetch
  })

  describe("AuthError", () => {
    it("é instância de Error e tem name AuthError", () => {
      const err = new AuthError("mensagem")
      expect(err).toBeInstanceOf(Error)
      expect(err).toBeInstanceOf(AuthError)
      expect(err.name).toBe("AuthError")
      expect(err.message).toBe("mensagem")
    })
  })

  describe("register", () => {
    it("envia POST e retorna User", async () => {
      const user = { id: "1", email: "a@b.com", role: "CLIENT", created_at: "2024-01-01" }
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({ ok: true, json: () => Promise.resolve(user) })
      const data: RegisterData = { email: "a@b.com", password: "senha123" }
      const result = await register(data)
      expect(result).toEqual(user)
      expect(global.fetch).toHaveBeenCalledWith(
        "http://test.api/api/auth/register",
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify({ email: data.email, password: data.password, role: "CLIENT" }),
        })
      )
    })

    it("usa role PHOTOGRAPHER quando informado", async () => {
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ id: "1", email: "a@b.com", role: "PHOTOGRAPHER", created_at: "2024-01-01" }),
      })
      await register({ email: "a@b.com", password: "x", role: "PHOTOGRAPHER" })
      const body = JSON.parse((global.fetch as jest.Mock).mock.calls[0][1].body)
      expect(body.role).toBe("PHOTOGRAPHER")
    })

    it("lança com mensagem do backend quando response não ok", async () => {
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: false,
        statusText: "Bad Request",
        json: () => Promise.resolve({ detail: "Email já cadastrado" }),
      })
      await expect(register({ email: "a@b.com", password: "x" })).rejects.toThrow("Email já cadastrado")
    })

    it("usa statusText quando detail não vem no JSON", async () => {
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: false,
        status: 400,
        statusText: "Bad Request",
        json: () => Promise.reject(new Error("parse error")),
      })
      await expect(register({ email: "a@b.com", password: "x" })).rejects.toThrow("Bad Request")
    })
  })

  describe("login", () => {
    it("salva tokens e user no localStorage e retorna AuthResponse", async () => {
      const authData = {
        access_token: "at",
        refresh_token: "rt",
        token_type: "Bearer",
        user: { id: "1", email: "a@b.com", role: "PHOTOGRAPHER", slug: "meu-nick" },
      }
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({ ok: true, json: () => Promise.resolve(authData) })
      const result = await login({ email: "a@b.com", password: "senha" })
      expect(result).toEqual(authData)
      expect(window.localStorage.getItem("access_token")).toBe("at")
      expect(window.localStorage.getItem("refresh_token")).toBe("rt")
      expect(JSON.parse(window.localStorage.getItem("user")!)).toEqual(authData.user)
    })

    it("lança AuthError com mensagem do backend quando não ok", async () => {
      ;(global.fetch as jest.Mock).mockResolvedValue({
        ok: false,
        statusText: "Unauthorized",
        json: () => Promise.resolve({ detail: "Email ou senha incorretos" }),
      })
      await expect(login({ email: "a@b.com", password: "x" })).rejects.toThrow(AuthError)
      await expect(login({ email: "a@b.com", password: "x" })).rejects.toThrow("Email ou senha incorretos")
    })

    it("lança AuthError para erro de rede (TypeError fetch)", async () => {
      ;(global.fetch as jest.Mock).mockRejectedValue(new TypeError("fetch failed"))
      await expect(login({ email: "a@b.com", password: "x" })).rejects.toThrow(AuthError)
      await expect(login({ email: "a@b.com", password: "x" })).rejects.toThrow("Erro de conexão")
    })
  })

  describe("logout", () => {
    it("remove access_token, refresh_token e user do localStorage", () => {
      window.localStorage.setItem("access_token", "x")
      window.localStorage.setItem("refresh_token", "y")
      window.localStorage.setItem("user", "{}")
      logout()
      expect(window.localStorage.getItem("access_token")).toBeNull()
      expect(window.localStorage.getItem("refresh_token")).toBeNull()
      expect(window.localStorage.getItem("user")).toBeNull()
    })
  })

  describe("getAccessToken", () => {
    it("retorna valor do localStorage quando existe", () => {
      window.localStorage.setItem("access_token", "token-abc")
      expect(getAccessToken()).toBe("token-abc")
    })
    it("retorna null quando não existe", () => {
      expect(getAccessToken()).toBeNull()
    })
  })

  describe("getStoredUser", () => {
    it("retorna usuário parseado quando existe", () => {
      const user = { id: "1", email: "a@b.com", role: "CLIENT", created_at: "2024-01-01" }
      window.localStorage.setItem("user", JSON.stringify(user))
      expect(getStoredUser()).toEqual(user)
    })
    it("retorna null quando não existe ou JSON inválido", () => {
      expect(getStoredUser()).toBeNull()
      window.localStorage.setItem("user", "invalid-json")
      expect(getStoredUser()).toBeNull()
    })
  })

  describe("isAuthenticated", () => {
    it("retorna true quando há access_token", () => {
      window.localStorage.setItem("access_token", "x")
      expect(isAuthenticated()).toBe(true)
    })
    it("retorna false quando não há access_token", () => {
      expect(isAuthenticated()).toBe(false)
    })
  })

  describe("getCurrentUser", () => {
    it("retorna null quando não há token", async () => {
      expect(await getCurrentUser()).toBeNull()
      expect(global.fetch).not.toHaveBeenCalled()
    })

    it("retorna user e atualiza localStorage quando ok", async () => {
      window.localStorage.setItem("access_token", "token")
      const user = { id: "1", email: "a@b.com", role: "PHOTOGRAPHER", created_at: "2024-01-01" }
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({ ok: true, json: () => Promise.resolve(user) })
      const result = await getCurrentUser()
      expect(result).toEqual(user)
      expect(window.localStorage.getItem("user")).toBe(JSON.stringify(user))
    })

    it("chama logout e retorna null quando response não ok", async () => {
      window.localStorage.setItem("access_token", "token")
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({ ok: false })
      const result = await getCurrentUser()
      expect(result).toBeNull()
      expect(window.localStorage.getItem("access_token")).toBeNull()
    })
  })

  describe("updateMySlug", () => {
    it("lança quando não há token", async () => {
      await expect(updateMySlug("nick")).rejects.toThrow("Usuário não autenticado")
    })
    it("envia PATCH com slug em lowercase e retorna User", async () => {
      window.localStorage.setItem("access_token", "token")
      const user = { id: "1", email: "a@b.com", role: "PHOTOGRAPHER", slug: "nick", created_at: "2024-01-01" }
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({ ok: true, json: () => Promise.resolve(user) })
      const result = await updateMySlug("  MeuNick  ")
      expect(result).toEqual(user)
      expect(global.fetch).toHaveBeenCalledWith(
        "http://test.api/api/auth/slug",
        expect.objectContaining({
          method: "PATCH",
          body: JSON.stringify({ slug: "meunick" }),
        })
      )
    })
    it("lança com detail do backend quando não ok", async () => {
      window.localStorage.setItem("access_token", "token")
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: false,
        json: () => Promise.resolve({ detail: "Slug já em uso" }),
      })
      await expect(updateMySlug("nick")).rejects.toThrow("Slug já em uso")
    })
  })

  describe("saveGeminiApiKey", () => {
    it("lança quando não autenticado", async () => {
      await expect(saveGeminiApiKey("key")).rejects.toThrow("Usuário não autenticado")
    })
    it("lança quando API Key inválida (menos de 10 caracteres)", async () => {
      window.localStorage.setItem("access_token", "token")
      await expect(saveGeminiApiKey("short")).rejects.toThrow("API Key inválida")
    })
    it("envia PUT e retorna status", async () => {
      window.localStorage.setItem("access_token", "token")
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ has_api_key: true, message: "OK" }),
      })
      const result = await saveGeminiApiKey("  my-key-12345  ")
      expect(result).toEqual({ has_api_key: true, message: "OK" })
      const body = JSON.parse((global.fetch as jest.Mock).mock.calls[0][1].body)
      expect(body.api_key).toBe("my-key-12345")
    })
  })

  describe("getGeminiApiKeyStatus", () => {
    it("lança quando não autenticado", async () => {
      await expect(getGeminiApiKeyStatus()).rejects.toThrow("Usuário não autenticado")
    })
    it("retorna status quando ok", async () => {
      window.localStorage.setItem("access_token", "token")
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ has_api_key: true, message: "Cadastrada" }),
      })
      const result = await getGeminiApiKeyStatus()
      expect(result.has_api_key).toBe(true)
    })
  })

  describe("deleteGeminiApiKey", () => {
    it("lança quando não autenticado", async () => {
      await expect(deleteGeminiApiKey()).rejects.toThrow("Usuário não autenticado")
    })
    it("envia DELETE e retorna status", async () => {
      window.localStorage.setItem("access_token", "token")
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ has_api_key: false, message: "Removida" }),
      })
      const result = await deleteGeminiApiKey()
      expect(result.has_api_key).toBe(false)
      expect((global.fetch as jest.Mock).mock.calls[0][1].method).toBe("DELETE")
    })
  })
})
