/**
 * Testes para lib/site-url.ts
 */

describe("lib/site-url", () => {
  const originalEnv = process.env

  afterEach(() => {
    process.env = { ...originalEnv }
    jest.resetModules()
  })

  describe("getSiteUrl", () => {
    it("usa NEXT_PUBLIC_SITE_URL quando definida", () => {
      process.env.NEXT_PUBLIC_SITE_URL = "https://registraae.com/"
      jest.resetModules()
      const { getSiteUrl } = require("@/lib/site-url")
      expect(getSiteUrl()).toBe("https://registraae.com")
    })

    it("usa VERCEL_PROJECT_PRODUCTION_URL quando SITE_URL não está definida", () => {
      delete process.env.NEXT_PUBLIC_SITE_URL
      delete process.env.SITE_URL
      process.env.VERCEL_PROJECT_PRODUCTION_URL = "registraae.com"
      jest.resetModules()
      const { getSiteUrl } = require("@/lib/site-url")
      expect(getSiteUrl()).toBe("https://registraae.com")
    })

    it("não usa VERCEL_URL (*.vercel.app) como canónico", () => {
      delete process.env.NEXT_PUBLIC_SITE_URL
      delete process.env.SITE_URL
      delete process.env.VERCEL_PROJECT_PRODUCTION_URL
      process.env.VERCEL_URL = "frontend-six-teal-86.vercel.app"
      process.env.VERCEL = "1"
      Object.assign(process.env, { NODE_ENV: "production" })
      jest.resetModules()
      const { getSiteUrl } = require("@/lib/site-url")
      expect(getSiteUrl()).toBe("https://registraae.com")
      expect(getSiteUrl()).not.toContain("vercel.app")
    })

    it("retorna localhost em desenvolvimento sem env", () => {
      delete process.env.NEXT_PUBLIC_SITE_URL
      delete process.env.SITE_URL
      delete process.env.VERCEL_PROJECT_PRODUCTION_URL
      delete process.env.VERCEL_URL
      Object.assign(process.env, { NODE_ENV: "development" })
      jest.resetModules()
      const { getSiteUrl } = require("@/lib/site-url")
      expect(getSiteUrl()).toBe("http://localhost:3000")
    })
  })

  describe("isPreviewDeployment", () => {
    it("é true em deploy preview da Vercel", () => {
      process.env.VERCEL = "1"
      process.env.VERCEL_ENV = "preview"
      jest.resetModules()
      const { isPreviewDeployment } = require("@/lib/site-url")
      expect(isPreviewDeployment()).toBe(true)
    })

    it("é false em produção", () => {
      process.env.VERCEL = "1"
      process.env.VERCEL_ENV = "production"
      jest.resetModules()
      const { isPreviewDeployment } = require("@/lib/site-url")
      expect(isPreviewDeployment()).toBe(false)
    })
  })
})
