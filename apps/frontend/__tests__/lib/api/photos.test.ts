/**
 * Testes para lib/api/photos.ts
 */
import {
  mapApiPhotoToPhoto,
  fetchPhotoOriginalImage,
  fetchPhotosByAlbumId,
  uploadPhoto,
  downloadPhoto,
  deletePhoto,
  type ApiPhoto,
} from "@/lib/api/photos"

jest.mock("@/lib/api/config", () => ({
  API_BASE_URL: "http://test.api",
  API_ENDPOINTS: {
    photosByAlbum: (id: string) => `/api/photos/album/${id}`,
    photo: (id: string) => `/api/photos/${id}`,
    photoDownload: (id: string) => `/api/photos/${id}/download`,
    uploadPhoto: (albumId: string) => `/api/photos/upload/${albumId}`,
  },
}))

const mockGetAccessToken = jest.fn()
jest.mock("@/lib/api/auth", () => ({
  getAccessToken: () => mockGetAccessToken(),
}))

describe("lib/api/photos", () => {
  beforeEach(() => {
    jest.clearAllMocks()
    global.fetch = jest.fn()
  })

  describe("mapApiPhotoToPhoto", () => {
    const minimalApiPhoto = (): ApiPhoto => ({
      id: "p1",
      album_id: "a1",
      original_path: "/path",
      watermark_path: "/wm",
      watermark_url: "https://cdn.com/wm.jpg",
      thumbnail_url: "https://cdn.com/thumb.jpg",
      created_at: "2024-01-01T00:00:00Z",
    })

    it("mapeia campos corretamente com thumbnail e watermark", () => {
      const api = minimalApiPhoto()
      const result = mapApiPhotoToPhoto(api, "https://original.com/img.jpg", 2.5)
      expect(result.id).toBe("p1")
      expect(result.albumId).toBe("a1")
      expect(result.thumbnailUrl).toBe("https://cdn.com/thumb.jpg")
      expect(result.originalUrl).toBe("https://original.com/img.jpg")
      expect(result.price).toBe(2.5)
      expect(result.isPurchased).toBe(false)
      expect(result.ai_processed).toBeUndefined()
    })

    it("usa watermark_url ou placeholder quando thumbnail_url é s3 (não usa s3)", () => {
      const api = { ...minimalApiPhoto(), thumbnail_url: "s3://bucket/key", watermark_url: null }
      const result = mapApiPhotoToPhoto(api)
      expect(result.thumbnailUrl).toBe("/placeholder.svg")
    })

    it("usa watermark_url como fallback para thumbnail quando thumbnail_url null", () => {
      const api = { ...minimalApiPhoto(), thumbnail_url: null }
      const result = mapApiPhotoToPhoto(api, "https://wm.com/photo.jpg")
      expect(result.thumbnailUrl).toBe("https://wm.com/photo.jpg")
    })

    it("define originalUrl undefined quando watermark é s3", () => {
      const api = { ...minimalApiPhoto(), watermark_url: "s3://b/k" }
      const result = mapApiPhotoToPhoto(api)
      expect(result.originalUrl).toBeUndefined()
    })
  })

  describe("fetchPhotoOriginalImage", () => {
    it("lança quando não autenticado", async () => {
      mockGetAccessToken.mockReturnValue(null)
      await expect(fetchPhotoOriginalImage("photo-1")).rejects.toThrow("Não autenticado")
    })

    it("retorna Blob quando ok", async () => {
      mockGetAccessToken.mockReturnValue("token")
      const blob = new Blob(["bytes"])
      ;(global.fetch as jest.Mock)
        .mockResolvedValueOnce({ ok: true, blob: () => Promise.resolve(blob) })
      const result = await fetchPhotoOriginalImage("photo-1")
      expect(result).toBe(blob)
      expect(global.fetch).toHaveBeenCalledWith(
        "http://test.api/api/photos/photo-1/image",
        expect.objectContaining({ method: "GET", headers: { Authorization: "Bearer token" } })
      )
    })

    it("lança com detail do JSON quando não ok", async () => {
      mockGetAccessToken.mockReturnValue("token")
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: false,
        text: () => Promise.resolve(JSON.stringify({ detail: "Foto não encontrada" })),
      })
      await expect(fetchPhotoOriginalImage("x")).rejects.toThrow("Foto não encontrada")
    })
  })

  describe("fetchPhotosByAlbumId", () => {
    it("retorna fotos mapeadas com preço do álbum", async () => {
      const apiPhotos: ApiPhoto[] = [
        {
          id: "1",
          album_id: "a1",
          original_path: "/o",
          watermark_path: "/w",
          watermark_url: "https://w.jpg",
          thumbnail_url: "https://t.jpg",
          created_at: "2024-01-01",
        },
      ]
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(apiPhotos),
      })
      const result = await fetchPhotosByAlbumId("a1", 3)
      expect(result).toHaveLength(1)
      expect(result[0].price).toBe(3)
      expect(result[0].thumbnailUrl).toBe("https://t.jpg")
    })

    it("lança quando response não ok", async () => {
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({ ok: false, statusText: "Not Found" })
      await expect(fetchPhotosByAlbumId("a1")).rejects.toThrow("Failed to fetch photos")
    })
  })

  describe("uploadPhoto", () => {
    it("lança quando não autenticado", async () => {
      mockGetAccessToken.mockReturnValue(null)
      const file = new File(["content"], "photo.jpg", { type: "image/jpeg" })
      await expect(uploadPhoto("album-1", file)).rejects.toThrow("Usuário não autenticado")
    })

    it("envia FormData e retorna PhotoUploadResponse quando ok", async () => {
      mockGetAccessToken.mockReturnValue("token")
      const file = new File(["content"], "photo.jpg", { type: "image/jpeg" })
      const response = { id: "p1", album_id: "a1", watermark_url: "https://w.jpg", created_at: "2024-01-01" }
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({ ok: true, json: () => Promise.resolve(response) })
      const result = await uploadPhoto("album-1", file)
      expect(result).toEqual(response)
      const call = (global.fetch as jest.Mock).mock.calls[0]
      expect(call[0]).toBe("http://test.api/api/photos/upload/album-1")
      expect(call[1].method).toBe("POST")
      expect(call[1].body).toBeInstanceOf(FormData)
    })

    it("lança com mensagem do backend quando não ok", async () => {
      mockGetAccessToken.mockReturnValue("token")
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: false,
        statusText: "Error",
        json: () => Promise.resolve({ detail: "Arquivo inválido" }),
      })
      await expect(uploadPhoto("a1", new File([], "x.jpg"))).rejects.toThrow("Failed to upload photo: Arquivo inválido")
    })
  })

  describe("downloadPhoto", () => {
    it("chama endpoint de download", async () => {
      ;(global.fetch as jest.Mock)
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ download_url: "https://cdn.com/photo.jpg" }),
        })
        .mockRejectedValueOnce(new Error("CORS"))
      const openSpy = jest.spyOn(window, "open").mockImplementation(() => null)
      await downloadPhoto("photo-1")
      expect(global.fetch).toHaveBeenCalledWith(
        "http://test.api/api/photos/photo-1/download",
        expect.objectContaining({ method: "GET" })
      )
      expect(openSpy).toHaveBeenCalledWith("https://cdn.com/photo.jpg", "_blank")
      openSpy.mockRestore()
    })

    it("lança quando response não ok", async () => {
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: false,
        statusText: "Forbidden",
        json: () => Promise.resolve({ detail: "Acesso negado" }),
      })
      await expect(downloadPhoto("p1")).rejects.toThrow("Acesso negado")
    })

    it("lança quando download_url não vem na resposta", async () => {
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({}),
      })
      await expect(downloadPhoto("p1")).rejects.toThrow("URL de download não retornada")
    })
  })

  describe("deletePhoto", () => {
    it("lança quando não autenticado", async () => {
      mockGetAccessToken.mockReturnValue(null)
      await expect(deletePhoto("p1")).rejects.toThrow("Usuário não autenticado")
    })

    it("retorna silenciosamente para 404", async () => {
      mockGetAccessToken.mockReturnValue("token")
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({ ok: false, status: 404, json: () => Promise.resolve({}) })
      await expect(deletePhoto("p1")).resolves.toBeUndefined()
    })

    it("lança mensagem amigável para 401/403", async () => {
      mockGetAccessToken.mockReturnValue("token")
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: false,
        status: 403,
        json: () => Promise.resolve({ detail: "Forbidden" }),
      })
      await expect(deletePhoto("p1")).rejects.toThrow("permissão")
    })

    it("lança mensagem de sessão expirada quando detail menciona token", async () => {
      mockGetAccessToken.mockReturnValue("token")
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: false,
        status: 401,
        json: () => Promise.resolve({ detail: "Token inválido ou expirado" }),
      })
      await expect(deletePhoto("p1")).rejects.toThrow("sessão expirou")
    })

    it("lança mensagem amigável para status 500", async () => {
      mockGetAccessToken.mockReturnValue("token")
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: false,
        status: 500,
        json: () => Promise.reject(new Error("parse error")),
      })
      await expect(deletePhoto("p1")).rejects.toThrow("Erro interno do servidor")
    })

    it("lança erro de conexão para erro não-Error", async () => {
      mockGetAccessToken.mockReturnValue("token")
      ;(global.fetch as jest.Mock).mockRejectedValueOnce("string error")
      await expect(deletePhoto("p1")).rejects.toThrow("Erro de conexão")
    })
  })
})
