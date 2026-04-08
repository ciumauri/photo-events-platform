/**
 * Testes para lib/api/photographers.ts
 */
import {
  getPhotographer,
  getPhotographerAlbums,
  getPhotographerBySlug,
  getPhotographerAlbumsBySlug,
  getPhotographerEvents,
  getPhotographerEventsBySlug,
} from "@/lib/api/photographers"

jest.mock("@/lib/api/config", () => ({
  API_BASE_URL: "http://test.api",
  API_ENDPOINTS: {
    photographer: (id: string) => `/api/photographers/${id}`,
    photographerAlbums: (id: string) => `/api/photographers/${id}/albums`,
    photographerBySlug: (slug: string) => `/api/photographers/by-slug/${encodeURIComponent(slug)}`,
    photographerAlbumsBySlug: (slug: string) =>
      `/api/photographers/by-slug/${encodeURIComponent(slug)}/albums`,
  },
}))

jest.mock("@/lib/api/albums", () => ({
  mapApiAlbumToAlbum: (album: { id: string; name: string }, name?: string) => ({
    id: album.id,
    name: album.name,
    photographerName: name ?? "Fotógrafo",
    date: new Date(),
    location: "",
    coverImage: "",
    photographerId: "",
    photographerSlug: "",
    totalPhotos: 0,
    pricePerPhoto: 0,
    category: "festas",
    categoryGroup: "festas",
  }),
}))

describe("lib/api/photographers", () => {
  beforeEach(() => {
    jest.clearAllMocks()
    global.fetch = jest.fn()
  })

  describe("getPhotographer", () => {
    it("retorna perfil quando ok", async () => {
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ id: "p1", email: "f@test.com", slug: "fotografo" }),
      })
      const result = await getPhotographer("p1")
      expect(result).toEqual({ id: "p1", email: "f@test.com", slug: "fotografo" })
      expect(global.fetch).toHaveBeenCalledWith(
        "http://test.api/api/photographers/p1",
        expect.objectContaining({ method: "GET" })
      )
    })

    it("retorna null para 404", async () => {
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({ ok: false, status: 404 })
      const result = await getPhotographer("inexistente")
      expect(result).toBeNull()
    })

    it("usa email como fallback para slug quando slug não vem", async () => {
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ id: "p1", email: "joao@test.com" }),
      })
      const result = await getPhotographer("p1")
      expect(result!.slug).toBe("joao")
    })

    it("lança para outro status não ok", async () => {
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({ ok: false, status: 500, statusText: "Error" })
      await expect(getPhotographer("p1")).rejects.toThrow("Falha ao buscar fotógrafo")
    })
  })

  describe("getPhotographerAlbums", () => {
    it("retorna álbuns mapeados", async () => {
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve([{ id: "a1", name: "Álbum 1" }]),
      })
      const result = await getPhotographerAlbums("p1", "João")
      expect(result).toHaveLength(1)
      expect(result[0].name).toBe("Álbum 1")
      expect(result[0].photographerName).toBe("João")
    })

    it("retorna array vazio para 404", async () => {
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({ ok: false, status: 404 })
      const result = await getPhotographerAlbums("p1")
      expect(result).toEqual([])
    })
  })

  describe("getPhotographerBySlug", () => {
    it("retorna perfil e usa slug do parâmetro quando não vem na resposta", async () => {
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ id: "p1", email: "x@y.com" }),
      })
      const result = await getPhotographerBySlug("meu-nick")
      expect(result).toEqual({ id: "p1", email: "x@y.com", slug: "meu-nick" })
      expect(global.fetch).toHaveBeenCalledWith(
        "http://test.api/api/photographers/by-slug/meu-nick",
        expect.any(Object)
      )
    })

    it("retorna null para 404", async () => {
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({ ok: false, status: 404 })
      expect(await getPhotographerBySlug("x")).toBeNull()
    })
  })

  describe("getPhotographerAlbumsBySlug", () => {
    it("retorna álbuns do fotógrafo pelo slug", async () => {
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve([{ id: "a1", name: "Evento" }]),
      })
      const result = await getPhotographerAlbumsBySlug("nick", "Fulano")
      expect(result).toHaveLength(1)
      expect(result[0].photographerName).toBe("Fulano")
    })

    it("retorna [] para 404", async () => {
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({ ok: false, status: 404 })
      expect(await getPhotographerAlbumsBySlug("x")).toEqual([])
    })
  })

  describe("aliases deprecated", () => {
    it("getPhotographerEvents é getPhotographerAlbums", () => {
      expect(getPhotographerEvents).toBe(getPhotographerAlbums)
    })
    it("getPhotographerEventsBySlug é getPhotographerAlbumsBySlug", () => {
      expect(getPhotographerEventsBySlug).toBe(getPhotographerAlbumsBySlug)
    })
  })
})
