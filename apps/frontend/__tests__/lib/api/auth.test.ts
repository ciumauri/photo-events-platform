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
  deleteAccount,
  uploadBadgeImage,
  deleteBadgeImage,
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

    it("converte TypeError de rede em mensagem amigável", async () => {
      ;(global.fetch as jest.Mock).mockRejectedValueOnce(new TypeError("Failed to fetch"))
      await expect(register({ email: "a@b.com", password: "x" })).rejects.toThrow(
        "Verifique sua internet",
      )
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

    it("usa Erro status: statusText quando JSON de erro do login falha", async () => {
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: false,
        status: 502,
        statusText: "Bad Gateway",
        json: () => Promise.reject(new Error("no json")),
      })
      try {
        await login({ email: "a@b.com", password: "x" })
        throw new Error("esperado: login rejeita")
      } catch (e) {
        expect(e).toBeInstanceOf(AuthError)
        expect((e as Error).message).toBe("Erro 502: Bad Gateway")
      }
    })

    it("lança AuthError para erro de rede (TypeError fetch)", async () => {
      ;(global.fetch as jest.Mock).mockRejectedValue(new TypeError("fetch failed"))
      await expect(login({ email: "a@b.com", password: "x" })).rejects.toThrow(AuthError)
      await expect(login({ email: "a@b.com", password: "x" })).rejects.toThrow("Erro de conexão")
    })

    it("AuthError com mensagem quando JSON de sucesso falha", async () => {
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: () => Promise.reject(new Error("corpo inválido")),
      })
      await expect(login({ email: "a@b.com", password: "x" })).rejects.toThrow("corpo inválido")
    })

    it("em development, avisa no console em erro inesperado no login", async () => {
      const prev = process.env.NODE_ENV
      Reflect.set(process.env, "NODE_ENV", "development")
      const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => {})
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: () => Promise.reject(new Error("oops")),
      })
      await expect(login({ email: "a@b.com", password: "x" })).rejects.toThrow(AuthError)
      expect(warnSpy).toHaveBeenCalled()
      warnSpy.mockRestore()
      Reflect.set(process.env, "NODE_ENV", prev)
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

    it("em erro de rede no fetch, faz logout e retorna null", async () => {
      window.localStorage.setItem("access_token", "token")
      ;(global.fetch as jest.Mock).mockRejectedValueOnce(new Error("network"))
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

    it("lança mensagem genérica quando JSON de erro falha", async () => {
      window.localStorage.setItem("access_token", "token")
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: false,
        json: () => Promise.reject(new Error("bad")),
      })
      await expect(updateMySlug("nick")).rejects.toThrow("Erro ao atualizar nick")
    })

    it("atualiza localStorage após sucesso", async () => {
      window.localStorage.setItem("access_token", "token")
      const user = { id: "1", email: "a@b.com", role: "PHOTOGRAPHER" as const, created_at: "2024-01-01" }
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({ ok: true, json: () => Promise.resolve(user) })
      const result = await updateMySlug("novo-nick")
      expect(result).toEqual(user)
      expect(JSON.parse(window.localStorage.getItem("user")!)).toEqual(user)
    })
  })

  describe("deleteAccount", () => {
    it("lança quando não há token", async () => {
      await expect(deleteAccount()).rejects.toThrow("Usuário não autenticado")
    })

    it("chama logout após DELETE ok", async () => {
      window.localStorage.setItem("access_token", "t")
      window.localStorage.setItem("refresh_token", "r")
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({ ok: true })
      await deleteAccount()
      expect(window.localStorage.getItem("access_token")).toBeNull()
    })

    it("lança com detail do JSON quando não ok", async () => {
      window.localStorage.setItem("access_token", "t")
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: false,
        status: 400,
        statusText: "Bad",
        json: () => Promise.resolve({ detail: "Conta bloqueada" }),
      })
      await expect(deleteAccount()).rejects.toThrow("Conta bloqueada")
    })

    it("usa status quando JSON de erro falha", async () => {
      window.localStorage.setItem("access_token", "t")
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: false,
        status: 503,
        statusText: "Down",
        json: () => Promise.reject(new Error("x")),
      })
      await expect(deleteAccount()).rejects.toThrow("503: Down")
    })
  })

  describe("uploadBadgeImage", () => {
    it("lança quando não autenticado", async () => {
      const file = new File([""], "b.png", { type: "image/png" })
      await expect(uploadBadgeImage(file)).rejects.toThrow("Usuário não autenticado")
    })

    it("envia POST FormData e atualiza user no storage", async () => {
      window.localStorage.setItem("access_token", "token")
      const user = { id: "1", email: "a@b.com", role: "PHOTOGRAPHER" as const, created_at: "2024-01-01" }
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({ ok: true, json: () => Promise.resolve(user) })
      const file = new File([new Uint8Array([1, 2, 3])], "badge.png", { type: "image/png" })
      const result = await uploadBadgeImage(file)
      expect(result).toEqual(user)
      expect(global.fetch).toHaveBeenCalledWith(
        "http://test.api/api/auth/badge-image",
        expect.objectContaining({ method: "POST", body: expect.any(FormData) }),
      )
    })

    it("lança com detail string quando não ok", async () => {
      window.localStorage.setItem("access_token", "token")
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: false,
        json: () => Promise.resolve({ detail: "Arquivo grande demais" }),
      })
      const file = new File([""], "x.png", { type: "image/png" })
      await expect(uploadBadgeImage(file)).rejects.toThrow("Arquivo grande demais")
    })

    it("lança mensagem genérica quando detail não é string", async () => {
      window.localStorage.setItem("access_token", "token")
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: false,
        json: () => Promise.resolve({ detail: { x: 1 } }),
      })
      const file = new File([""], "x.png", { type: "image/png" })
      await expect(uploadBadgeImage(file)).rejects.toThrow("Erro ao enviar imagem do badge")
    })
  })

  describe("deleteBadgeImage", () => {
    it("lança quando não autenticado", async () => {
      await expect(deleteBadgeImage()).rejects.toThrow("Usuário não autenticado")
    })

    it("DELETE ok retorna user e atualiza storage", async () => {
      window.localStorage.setItem("access_token", "token")
      const user = { id: "1", email: "a@b.com", role: "PHOTOGRAPHER" as const, created_at: "2024-01-01" }
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({ ok: true, json: () => Promise.resolve(user) })
      expect(await deleteBadgeImage()).toEqual(user)
    })

    it("lança com detail quando não ok", async () => {
      window.localStorage.setItem("access_token", "token")
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: false,
        json: () => Promise.resolve({ detail: "Falhou" }),
      })
      await expect(deleteBadgeImage()).rejects.toThrow("Falhou")
    })

    it("lança mensagem genérica quando detail não é string", async () => {
      window.localStorage.setItem("access_token", "token")
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: false,
        json: () => Promise.resolve({ detail: 123 }),
      })
      await expect(deleteBadgeImage()).rejects.toThrow("Erro ao remover imagem do badge")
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
    it("lança quando API Key vazia ou só espaços", async () => {
      window.localStorage.setItem("access_token", "token")
      await expect(saveGeminiApiKey("   ")).rejects.toThrow("API Key inválida")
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
    it("lança com detail quando PUT não ok", async () => {
      window.localStorage.setItem("access_token", "token")
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: false,
        json: () => Promise.resolve({ detail: "Chave rejeitada" }),
      })
      await expect(saveGeminiApiKey("12345678901")).rejects.toThrow("Chave rejeitada")
    })
    it("lança mensagem genérica quando não ok e sem detail", async () => {
      window.localStorage.setItem("access_token", "token")
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: false,
        json: () => Promise.resolve({}),
      })
      await expect(saveGeminiApiKey("12345678901")).rejects.toThrow("Erro ao salvar API Key")
    })
    it("lança mensagem genérica quando JSON de erro falha", async () => {
      window.localStorage.setItem("access_token", "token")
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: false,
        json: () => Promise.reject(new Error("parse")),
      })
      await expect(saveGeminiApiKey("12345678901")).rejects.toThrow("Erro ao salvar API Key")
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
    it("lança com detail quando DELETE não ok", async () => {
      window.localStorage.setItem("access_token", "token")
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: false,
        json: () => Promise.resolve({ detail: "Não autorizado" }),
      })
      await expect(deleteGeminiApiKey()).rejects.toThrow("Não autorizado")
    })
    it("lança mensagem padrão quando não ok sem detail", async () => {
      window.localStorage.setItem("access_token", "token")
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: false,
        json: () => Promise.resolve({}),
      })
      await expect(deleteGeminiApiKey()).rejects.toThrow("Erro ao remover API Key")
    })
    it("lança mensagem padrão quando JSON de erro falha", async () => {
      window.localStorage.setItem("access_token", "token")
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: false,
        json: () => Promise.reject(new Error("bad")),
      })
      await expect(deleteGeminiApiKey()).rejects.toThrow("Erro ao remover API Key")
    })
  })
})
