/**
 * Testes para lib/api/albums.ts
 */
import {
  mapApiAlbumToAlbum,
  fetchAlbums,
  fetchMyAlbums,
  fetchAlbumById,
  createAlbum,
  updateAlbum,
  deleteAlbum,
  fetchEvents,
  fetchEventById,
  createEvent,
  updateEvent,
  mapApiEventToEvent,
  type ApiAlbum,
  type CreateAlbumData,
  type UpdateAlbumData,
} from "@/lib/api/albums"

// Mock config para controlar API_BASE_URL
jest.mock("@/lib/api/config", () => ({
  API_BASE_URL: "http://test.api",
  API_ENDPOINTS: {
    albums: "/api/albums/",
    albumCategories: "/api/albums/categories",
    album: (id: string) => `/api/albums/${id}`,
    albumsMine: "/api/albums/mine",
  },
}))

const mockGetAccessToken = jest.fn()
jest.mock("@/lib/api/auth", () => ({
  getAccessToken: () => mockGetAccessToken(),
}))

describe("lib/api/albums", () => {
  const originalFetch = global.fetch

  beforeEach(() => {
    jest.clearAllMocks()
    global.fetch = jest.fn()
  })

  afterAll(() => {
    global.fetch = originalFetch
  })

  describe("mapApiAlbumToAlbum", () => {
    it("converte ApiAlbum para Album com todos os campos", () => {
      const api: ApiAlbum = {
        id: "uuid-1",
        name: "Casamento Silva",
        date: "2024-06-15",
        status: "PUBLISHED",
        photographer_id: "photographer-uuid",
        photographer_slug: "joao-foto",
        location: "São Paulo",
        cover_image: "https://example.com/cover.jpg",
        category: "CASAMENTO",
        price_per_photo: "2.50",
        allow_free_download: true,
        allow_progressive_discount: false,
        total_photos: 100,
        created_at: "2024-01-01T00:00:00Z",
      }
      const result = mapApiAlbumToAlbum(api, "João Fotógrafo")
      expect(result.id).toBe("uuid-1")
      expect(result.name).toBe("Casamento Silva")
      expect(result.date).toEqual(new Date("2024-06-15"))
      expect(result.location).toBe("São Paulo")
      expect(result.coverImage).toBe("https://example.com/cover.jpg")
      expect(result.photographerId).toBe("photographer-uuid")
      expect(result.photographerName).toBe("João Fotógrafo")
      expect(result.photographerSlug).toBe("joao-foto")
      expect(result.totalPhotos).toBe(100)
      expect(result.pricePerPhoto).toBe(2.5)
      expect(result.category).toBe("casamento")
      expect(result.categoryGroup).toBe("casamento")
      expect(result.allowFreeDownload).toBe(true)
      expect(result.allowProgressiveDiscount).toBe(false)
    })

    it("usa valores padrão quando campos opcionais são null/undefined", () => {
      const api: ApiAlbum = {
        id: "uuid-2",
        name: "Álbum",
        date: "2024-01-01",
        status: "PUBLISHED",
        photographer_id: "p1",
        location: null,
        cover_image: null,
        category: null,
        created_at: "2024-01-01T00:00:00Z",
      }
      const result = mapApiAlbumToAlbum(api)
      expect(result.location).toBe("Local não informado")
      expect(result.coverImage).toBe("/album-empty-cover.svg")
      expect(result.photographerName).toBe("Fotógrafo")
      expect(result.photographerSlug).toBe("fotografo")
      expect(result.totalPhotos).toBe(0)
      expect(result.pricePerPhoto).toBeUndefined()
      expect(result.category).toBe("")
      expect(result.categoryGroup).toBe("")
      expect(result.allowFreeDownload).toBe(false)
      expect(result.allowProgressiveDiscount).toBe(false)
    })

    it("converte categorias do backend para slug (sem fallback para OUTRO ou categoria vazia)", () => {
      expect(mapApiAlbumToAlbum({ ...minimalApiAlbum(), category: "FESTA" }).category).toBe("festas")
      expect(mapApiAlbumToAlbum({ ...minimalApiAlbum(), category: "FORMATURA" }).category).toBe("formatura")
      expect(mapApiAlbumToAlbum({ ...minimalApiAlbum(), category: "CORPORATIVO" }).category).toBe("corporativo")
      expect(mapApiAlbumToAlbum({ ...minimalApiAlbum(), category: "OUTRO" }).category).toBe("")
      expect(mapApiAlbumToAlbum({ ...minimalApiAlbum(), category: "FUTEBOL" }).category).toBe("futebol")
    })

    it("OUTRO legado com category_slug usa o slug (grupo vazio)", () => {
      const r = mapApiAlbumToAlbum({
        ...minimalApiAlbum(),
        category: "OUTRO",
        category_slug: "mountain-bike",
      })
      expect(r.category).toBe("mountain-bike")
      expect(r.categoryGroup).toBe("")
    })

    it("rejeita enum de categoria desconhecido na API", () => {
      expect(() =>
        mapApiAlbumToAlbum({ ...minimalApiAlbum(), category: "XYZ" }),
      ).toThrow("desconhecido")
    })

    it("usa category_slug para o rótulo quando a API envia (ex.: mountain-bike)", () => {
      const r = mapApiAlbumToAlbum({
        ...minimalApiAlbum(),
        category: "CORRIDA",
        category_slug: "mountain-bike",
      })
      expect(r.category).toBe("mountain-bike")
      expect(r.categoryGroup).toBe("corrida")
    })
  })

  describe("fetchAlbums", () => {
    it("retorna apenas álbuns publicados e visíveis na lista pública", async () => {
      const apiAlbums: ApiAlbum[] = [
        { ...minimalApiAlbum(), id: "1", name: "A", status: "PUBLISHED", visible_in_public_list: true },
        { ...minimalApiAlbum(), id: "2", name: "B", status: "DRAFT", visible_in_public_list: true },
        { ...minimalApiAlbum(), id: "3", name: "C", status: "PUBLISHED", visible_in_public_list: true },
        { ...minimalApiAlbum(), id: "4", name: "D", status: "PUBLISHED", visible_in_public_list: false },
      ]
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve({
            items: apiAlbums.filter(
              (a) => a.status === "PUBLISHED" && a.visible_in_public_list
            ),
            total: 2,
            skip: 0,
            limit: 100,
          }),
      })
      const result = await fetchAlbums()
      expect(result).toHaveLength(2)
      expect(result.map((a) => a.name)).toEqual(["A", "C"])
    })

    it("lança erro quando response não ok", async () => {
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({ ok: false, statusText: "Server Error" })
      await expect(fetchAlbums()).rejects.toThrow("Failed to fetch albums")
    })
  })

  describe("fetchMyAlbums", () => {
    it("lança quando não há token", async () => {
      mockGetAccessToken.mockReturnValue(null)
      await expect(fetchMyAlbums()).rejects.toThrow("Usuário não autenticado")
      expect(global.fetch).not.toHaveBeenCalled()
    })

    it("retorna álbuns mapeados quando há token", async () => {
      mockGetAccessToken.mockReturnValue("token-123")
      const apiAlbums: ApiAlbum[] = [{ ...minimalApiAlbum(), id: "1", name: "Meu Álbum" }]
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(apiAlbums),
      })
      const result = await fetchMyAlbums()
      expect(result).toHaveLength(1)
      expect(result[0].name).toBe("Meu Álbum")
      expect(global.fetch).toHaveBeenCalledWith(
        "http://test.api/api/albums/mine",
        expect.objectContaining({
          method: "GET",
          headers: { "Content-Type": "application/json", Authorization: "Bearer token-123" },
        })
      )
    })

    it("lança quando API retorna erro", async () => {
      mockGetAccessToken.mockReturnValue("token")
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({ ok: false, statusText: "Forbidden" })
      await expect(fetchMyAlbums()).rejects.toThrow("Falha ao carregar álbuns")
    })
  })

  describe("fetchAlbumById", () => {
    it("retorna null para 404", async () => {
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({ ok: false, status: 404 })
      const result = await fetchAlbumById("album-1")
      expect(result).toBeNull()
    })

    it("retorna álbum mapeado quando ok", async () => {
      const api = { ...minimalApiAlbum(), id: "album-1", name: "Álbum Um" }
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({ ok: true, json: () => Promise.resolve(api) })
      const result = await fetchAlbumById("album-1")
      expect(result).not.toBeNull()
      expect(result!.name).toBe("Álbum Um")
    })

    it("lança com mensagem do backend quando detail é string", async () => {
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: false,
        status: 400,
        statusText: "Bad Request",
        json: () => Promise.resolve({ detail: "Invalid ID" }),
      })
      await expect(fetchAlbumById("x")).rejects.toThrow("Invalid ID")
    })
  })

  describe("createAlbum", () => {
    it("lança quando não autenticado", async () => {
      mockGetAccessToken.mockReturnValue(null)
      await expect(createAlbum({ name: "A", date: "2024-01-01" })).rejects.toThrow("Usuário não autenticado")
    })

    it("envia category_slug e retorna álbum", async () => {
      mockGetAccessToken.mockReturnValue("token")
      const created: ApiAlbum = { ...minimalApiAlbum(), id: "new-1", name: "Novo" }
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({ ok: true, json: () => Promise.resolve(created) })
      const data: CreateAlbumData = {
        name: "Novo",
        date: "2024-06-01",
        location: "SP",
        category_slug: "festas",
      }
      const result = await createAlbum(data)
      expect(result.name).toBe("Novo")
      const postCall = (global.fetch as jest.Mock).mock.calls.find((c) => c[1]?.method === "POST")
      expect(postCall).toBeDefined()
      const body = JSON.parse(postCall![1].body)
      expect(body.category_slug).toBe("festas")
      expect(body.category).toBeUndefined()
    })
  })

  describe("updateAlbum", () => {
    it("lança quando não autenticado", async () => {
      mockGetAccessToken.mockReturnValue(null)
      await expect(updateAlbum("id", { name: "X" })).rejects.toThrow("Usuário não autenticado")
    })

    it("envia PUT e retorna álbum atualizado", async () => {
      mockGetAccessToken.mockReturnValue("token")
      const updated: ApiAlbum = { ...minimalApiAlbum(), id: "id-1", name: "Atualizado" }
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({ ok: true, json: () => Promise.resolve(updated) })
      const data: UpdateAlbumData = { name: "Atualizado", price_per_photo: 3 }
      const result = await updateAlbum("id-1", data)
      expect(result.name).toBe("Atualizado")
      expect(global.fetch).toHaveBeenCalledWith(
        "http://test.api/api/albums/id-1",
        expect.objectContaining({
          method: "PUT",
          headers: { "Content-Type": "application/json", Authorization: "Bearer token" },
        })
      )
    })

    it("lança com detail string quando PUT falha", async () => {
      mockGetAccessToken.mockReturnValue("token")
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: false,
        statusText: "Bad Request",
        json: () => Promise.resolve({ detail: "Nome inválido" }),
      })
      await expect(updateAlbum("id-1", { name: "X" })).rejects.toThrow("Nome inválido")
    })

    it("lança com detail serializado quando não é string", async () => {
      mockGetAccessToken.mockReturnValue("token")
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: false,
        statusText: "Error",
        json: () => Promise.resolve({ detail: [{ msg: "erro" }] }),
      })
      await expect(updateAlbum("id-1", { name: "X" })).rejects.toThrow(
        `[{"msg":"erro"}]`,
      )
    })

    it("usa message quando detail ausente", async () => {
      mockGetAccessToken.mockReturnValue("token")
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: false,
        statusText: "ignored",
        json: () => Promise.resolve({ message: "Algo falhou" }),
      })
      await expect(updateAlbum("id-1", { name: "X" })).rejects.toThrow("Algo falhou")
    })

    it("usa statusText quando JSON de erro não parseia", async () => {
      mockGetAccessToken.mockReturnValue("token")
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: false,
        statusText: "Server Error",
        json: () => Promise.reject(new SyntaxError("bad json")),
      })
      await expect(updateAlbum("id-1", { name: "X" })).rejects.toThrow("Server Error")
    })

    it("repropaga erro de rede no catch externo", async () => {
      mockGetAccessToken.mockReturnValue("token")
      const err = new TypeError("network down")
      ;(global.fetch as jest.Mock).mockRejectedValueOnce(err)
      await expect(updateAlbum("id-1", { name: "X" })).rejects.toThrow("network down")
    })
  })

  describe("deleteAlbum", () => {
    it("lança quando não autenticado", async () => {
      mockGetAccessToken.mockReturnValue(null)
      await expect(deleteAlbum("album-1")).rejects.toThrow("Usuário não autenticado")
      expect(global.fetch).not.toHaveBeenCalled()
    })

    it("resolve quando DELETE ok", async () => {
      mockGetAccessToken.mockReturnValue("token")
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({ ok: true })
      await expect(deleteAlbum("album-1")).resolves.toBeUndefined()
      expect(global.fetch).toHaveBeenCalledWith(
        "http://test.api/api/albums/album-1",
        expect.objectContaining({ method: "DELETE", headers: { Authorization: "Bearer token" } }),
      )
    })

    it("lança com detail string quando DELETE falha", async () => {
      mockGetAccessToken.mockReturnValue("token")
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: false,
        statusText: "Forbidden",
        json: () => Promise.resolve({ detail: "Sem permissão" }),
      })
      await expect(deleteAlbum("album-1")).rejects.toThrow("Sem permissão")
    })

    it("lança com detail JSON quando não é string", async () => {
      mockGetAccessToken.mockReturnValue("token")
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: false,
        statusText: "Error",
        json: () => Promise.resolve({ detail: { code: 1 } }),
      })
      await expect(deleteAlbum("album-1")).rejects.toThrow('{"code":1}')
    })

    it("usa statusText quando corpo de erro não é JSON", async () => {
      mockGetAccessToken.mockReturnValue("token")
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: false,
        statusText: "Gateway Timeout",
        json: () => Promise.reject(new Error("not json")),
      })
      await expect(deleteAlbum("album-1")).rejects.toThrow("Gateway Timeout")
    })
  })

  describe("aliases deprecated", () => {
    it("fetchEvents é fetchAlbums", () => {
      expect(fetchEvents).toBe(fetchAlbums)
    })
    it("fetchEventById é fetchAlbumById", () => {
      expect(fetchEventById).toBe(fetchAlbumById)
    })
    it("createEvent é createAlbum", () => {
      expect(createEvent).toBe(createAlbum)
    })
    it("updateEvent é updateAlbum", () => {
      expect(updateEvent).toBe(updateAlbum)
    })
    it("mapApiEventToEvent é mapApiAlbumToAlbum", () => {
      expect(mapApiEventToEvent).toBe(mapApiAlbumToAlbum)
    })
  })
})

function minimalApiAlbum(): ApiAlbum {
  return {
    id: "id",
    name: "Name",
    date: "2024-01-01",
    status: "PUBLISHED",
    photographer_id: "pid",
    created_at: "2024-01-01T00:00:00Z",
  }
}
