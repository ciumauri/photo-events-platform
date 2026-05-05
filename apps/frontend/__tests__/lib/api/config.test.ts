/**
 * Testes para lib/api/config.ts
 */

describe("lib/api/config", () => {
  const originalEnv = process.env

  afterEach(() => {
    process.env = { ...originalEnv }
    jest.resetModules()
  })

  describe("getApiBaseUrl", () => {
    it("retorna URL da variável NEXT_PUBLIC_SERVER_URL quando definida", () => {
      process.env.NEXT_PUBLIC_SERVER_URL = "https://api.example.com"
      process.env.NEXT_PUBLIC_API_URL = ""
      jest.resetModules()
      const { getApiBaseUrl } = require("@/lib/api/config")
      expect(getApiBaseUrl()).toBe("https://api.example.com")
    })

    it("retorna localhost quando URL contém backend:8000 (Docker)", () => {
      process.env.NEXT_PUBLIC_SERVER_URL = "http://backend:8000"
      process.env.NEXT_PUBLIC_API_URL = ""
      jest.resetModules()
      const { getApiBaseUrl } = require("@/lib/api/config")
      expect(getApiBaseUrl()).toBe("http://localhost:8000")
    })

    it("usa NEXT_PUBLIC_API_URL quando NEXT_PUBLIC_SERVER_URL não está definida", () => {
      delete process.env.NEXT_PUBLIC_SERVER_URL
      process.env.NEXT_PUBLIC_API_URL = "https://api.fallback.com"
      jest.resetModules()
      const { getApiBaseUrl } = require("@/lib/api/config")
      expect(getApiBaseUrl()).toBe("https://api.fallback.com")
    })

    it("retorna localhost quando sem env (desenvolvimento servidor)", () => {
      delete process.env.NEXT_PUBLIC_SERVER_URL
      delete process.env.NEXT_PUBLIC_API_URL
      delete process.env.VERCEL
      delete process.env.NEXT_PUBLIC_VERCEL_URL
      Reflect.set(process.env, "NODE_ENV", "test")
      jest.resetModules()
      const { getApiBaseUrl } = require("@/lib/api/config")
      expect(getApiBaseUrl()).toBe("http://localhost:8000")
    })

    it("no cliente com hostname não local retorna api.registraae.com", () => {
      const { getApiBaseUrlFromEnv } = require("@/lib/api/config")
      const win = { location: { hostname: "app.registraae.com" } } as Window
      const env = {}
      expect(getApiBaseUrlFromEnv(env, win)).toBe("https://api.registraae.com")
    })

    it("no cliente com hostname localhost retorna localhost:8000", () => {
      const { getApiBaseUrlFromEnv } = require("@/lib/api/config")
      const win = { location: { hostname: "localhost" } } as Window
      const env = {}
      expect(getApiBaseUrlFromEnv(env, win)).toBe("http://localhost:8000")
    })

    it("no servidor com VERCEL retorna api.registraae.com", () => {
      const { getApiBaseUrlFromEnv } = require("@/lib/api/config")
      expect(getApiBaseUrlFromEnv({ VERCEL: "1" }, undefined)).toBe("https://api.registraae.com")
    })

    it("no servidor com NEXT_PUBLIC_VERCEL_URL retorna api.registraae.com", () => {
      const { getApiBaseUrlFromEnv } = require("@/lib/api/config")
      expect(
        getApiBaseUrlFromEnv({ NEXT_PUBLIC_VERCEL_URL: "my-app.vercel.app" }, undefined)
      ).toBe("https://api.registraae.com")
    })

    it("no servidor com NODE_ENV=production retorna api.registraae.com", () => {
      const { getApiBaseUrlFromEnv } = require("@/lib/api/config")
      expect(getApiBaseUrlFromEnv({ NODE_ENV: "production" }, undefined)).toBe(
        "https://api.registraae.com"
      )
    })
  })

  describe("API_ENDPOINTS", () => {
    it("expõe endpoints com funções para IDs", () => {
      const { API_ENDPOINTS } = require("@/lib/api/config")
      expect(API_ENDPOINTS.albums).toBe("/api/albums/")
      expect(API_ENDPOINTS.album("id-123")).toBe("/api/albums/id-123")
      expect(API_ENDPOINTS.photographer("p1")).toBe("/api/photographers/p1")
      expect(API_ENDPOINTS.photographerBySlug("meu-nick")).toBe(
        "/api/photographers/by-slug/meu-nick"
      )
      expect(API_ENDPOINTS.photosByAlbum("a1")).toBe("/api/photos/album/a1")
      expect(API_ENDPOINTS.photoDownload("ph1")).toBe("/api/photos/ph1/download")
      expect(API_ENDPOINTS.dashboardStats).toBe("/api/dashboard/stats")
      expect(API_ENDPOINTS.dashboardWallet).toBe("/api/dashboard/wallet")
      expect(API_ENDPOINTS.albumsMine).toBe("/api/albums/mine")
    })
  })
})
