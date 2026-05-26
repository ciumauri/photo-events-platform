/**
 * Testes para lib/api/photos.ts
 */
import {
  mapApiPhotoToPhoto,
  fetchPhotoOriginalImage,
  fetchPhotosByAlbumId,
  fetchPhotosByAlbumPage,
  uploadPhoto,
  downloadPhoto,
  downloadPhotosAsZip,
  downloadPhotosAsGalleryFiles,
  createShareDownloadLink,
  downloadSharedPhotosZip,
  downloadSharedPhotosFromShareToken,
  deletePhoto,
  type ApiPhoto,
} from "@/lib/api/photos"

jest.mock("@/lib/api/config", () => ({
  API_BASE_URL: "http://test.api",
  API_ENDPOINTS: {
    photosByAlbum: (id: string) => `/api/photos/album/${id}`,
    photo: (id: string) => `/api/photos/${id}`,
    photoDownload: (id: string) => `/api/photos/${id}/download`,
    photosDownloadZip: "/api/photos/download-zip",
    photosShareDownloadLink: "/api/photos/share-download-link",
    photosShareDownload: "/api/photos/share-download",
    photosShareDownloadManifest: "/api/photos/share-download-manifest",
    uploadPhoto: (albumId: string) => `/api/photos/upload/${albumId}`,
  },
}))

const mockGetAccessToken = jest.fn()
jest.mock("@/lib/api/auth", () => ({
  getAccessToken: () => mockGetAccessToken(),
}))

function stubUrlObjectApi() {
  const prevCreate = window.URL.createObjectURL
  const prevRevoke = window.URL.revokeObjectURL
  window.URL.createObjectURL = jest.fn(() => "blob:http://localhost/mock") as typeof window.URL.createObjectURL
  window.URL.revokeObjectURL = jest.fn() as typeof window.URL.revokeObjectURL
  return () => {
    window.URL.createObjectURL = prevCreate
    window.URL.revokeObjectURL = prevRevoke
  }
}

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

  describe("fetchPhotosByAlbumPage", () => {
    it("retorna página mapeada com preço do álbum", async () => {
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve({
            items: [
              {
                id: "1",
                album_id: "a1",
                original_path: "/o",
                watermark_path: "/w",
                watermark_url: "https://w.jpg",
                thumbnail_url: "https://t.jpg",
                created_at: "2024-01-01",
              },
            ],
            total: 120,
            page: 1,
            page_size: 100,
            has_more: true,
          }),
      })
      const result = await fetchPhotosByAlbumPage("a1", { pricePerPhoto: 3 })
      expect(result.items).toHaveLength(1)
      expect(result.items[0].price).toBe(3)
      expect(result.total).toBe(120)
      expect(result.hasMore).toBe(true)
      expect((global.fetch as jest.Mock).mock.calls[0][0]).toContain("page=1")
      expect((global.fetch as jest.Mock).mock.calls[0][0]).toContain("page_size=100")
    })
  })

  describe("fetchPhotosByAlbumId", () => {
    it("busca por ids sem paginar todas as páginas", async () => {
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve({
            items: [
              {
                id: "p9",
                album_id: "a1",
                original_path: "/o",
                watermark_path: "/w",
                watermark_url: "https://w.jpg",
                thumbnail_url: "https://t.jpg",
                created_at: "2024-01-01",
              },
            ],
            total: 1,
            page: 1,
            page_size: 1,
            has_more: false,
          }),
      })
      const result = await fetchPhotosByAlbumId("a1", 2, ["p9"])
      expect(result).toHaveLength(1)
      expect((global.fetch as jest.Mock).mock.calls[0][0]).toContain("ids=p9")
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
      mockGetAccessToken.mockReturnValue("token")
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
      expect(openSpy).toHaveBeenCalledWith("https://cdn.com/photo.jpg", "_blank", "noopener,noreferrer")
      openSpy.mockRestore()
    })

    it("no iPhone abre a URL pré-assinada sem segundo fetch (Safari iOS)", async () => {
      const prevUA = navigator.userAgent
      const prevPlat = navigator.platform
      const prevTouch = navigator.maxTouchPoints
      Object.defineProperty(navigator, "userAgent", {
        configurable: true,
        value:
          "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
      })
      Object.defineProperty(navigator, "platform", { configurable: true, value: "iPhone" })
      Object.defineProperty(navigator, "maxTouchPoints", { configurable: true, value: 5 })
      mockGetAccessToken.mockReturnValue("token")
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ download_url: "https://cdn.com/photo.jpg" }),
      })
      const openSpy = jest.spyOn(window, "open").mockImplementation(() => ({} as Window))
      try {
        await downloadPhoto("photo-1")
        expect(global.fetch).toHaveBeenCalledTimes(1)
        expect(openSpy).toHaveBeenCalledWith("https://cdn.com/photo.jpg", "_blank", "noopener,noreferrer")
      } finally {
        openSpy.mockRestore()
        Object.defineProperty(navigator, "userAgent", { configurable: true, value: prevUA })
        Object.defineProperty(navigator, "platform", { configurable: true, value: prevPlat })
        Object.defineProperty(navigator, "maxTouchPoints", { configurable: true, value: prevTouch })
      }
    })

    it("lança quando response não ok", async () => {
      mockGetAccessToken.mockReturnValue("token")
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: false,
        statusText: "Forbidden",
        json: () => Promise.resolve({ detail: "Acesso negado" }),
      })
      await expect(downloadPhoto("p1")).rejects.toThrow("Acesso negado")
    })

    it("lança quando download_url não vem na resposta", async () => {
      mockGetAccessToken.mockReturnValue("token")
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({}),
      })
      await expect(downloadPhoto("p1")).rejects.toThrow("URL de download não retornada")
    })
  })

  describe("downloadPhotosAsGalleryFiles", () => {
    it("no desktop descarrega cada foto (sem partilha em lote)", async () => {
      const restoreUrl = stubUrlObjectApi()
      mockGetAccessToken.mockReturnValue("token")
      const imgBlob = new Blob(["x"], { type: "image/jpeg" })
      ;(global.fetch as jest.Mock)
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ download_url: "https://cdn.com/a.jpg" }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ download_url: "https://cdn.com/b.jpg" }),
        })
        .mockResolvedValueOnce({
          ok: true,
          blob: () => Promise.resolve(imgBlob),
        })
        .mockResolvedValueOnce({
          ok: true,
          blob: () => Promise.resolve(imgBlob),
        })
      const clickSpy = jest.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {})
      try {
        await downloadPhotosAsGalleryFiles(["id-1", "id-2"])
        expect(clickSpy).toHaveBeenCalledTimes(2)
        expect(global.fetch).toHaveBeenCalledTimes(4)
      } finally {
        clickSpy.mockRestore()
        restoreUrl()
      }
    }, 15_000)
  })

  describe("downloadPhotosAsZip", () => {
    it("POST zip e dispara download do blob", async () => {
      const restoreUrl = stubUrlObjectApi()
      mockGetAccessToken.mockReturnValue("token")
      const zipBytes = new Uint8Array([80, 75, 3, 4]).buffer
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        blob: () => Promise.resolve(new Blob([zipBytes], { type: "application/zip" })),
      })
      const clickSpy = jest.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {})
      try {
        await downloadPhotosAsZip(["id-1", "id-2"])
        expect(global.fetch).toHaveBeenCalledWith(
          "http://test.api/api/photos/download-zip",
          expect.objectContaining({
            method: "POST",
            body: JSON.stringify({ photo_ids: ["id-1", "id-2"] }),
          }),
        )
        expect(clickSpy).toHaveBeenCalled()
      } finally {
        clickSpy.mockRestore()
        restoreUrl()
      }
    })

    it("lança quando resposta não ok", async () => {
      mockGetAccessToken.mockReturnValue("token")
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: false,
        statusText: "Bad",
        json: () => Promise.resolve({ detail: "ZIP recusado" }),
      })
      await expect(downloadPhotosAsZip(["a"])).rejects.toThrow("ZIP recusado")
    })
  })

  describe("createShareDownloadLink", () => {
    it("lança quando não autenticado", async () => {
      mockGetAccessToken.mockReturnValue(null)
      await expect(createShareDownloadLink(["p1"])).rejects.toThrow("sessão")
    })

    it("POST e devolve token", async () => {
      mockGetAccessToken.mockReturnValue("token")
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve({
            token: "jwt-here",
            expires_at: "2026-04-02T12:00:00Z",
          }),
      })
      const r = await createShareDownloadLink(["p1", "p1"], 12)
      expect(r.token).toBe("jwt-here")
      expect(global.fetch).toHaveBeenCalledWith(
        "http://test.api/api/photos/share-download-link",
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify({ photo_ids: ["p1"], ttl_hours: 12 }),
        }),
      )
    })
  })

  describe("downloadSharedPhotosZip", () => {
    it("GET share-download e dispara download", async () => {
      const restoreUrl = stubUrlObjectApi()
      const zipBytes = new Uint8Array([80, 75, 3, 4]).buffer
      ;(global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        blob: () => Promise.resolve(new Blob([zipBytes], { type: "application/zip" })),
      })
      const clickSpy = jest.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {})
      try {
        await downloadSharedPhotosZip("eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.fake")
        expect(global.fetch).toHaveBeenCalledWith(
          expect.stringContaining("/api/photos/share-download?token="),
          expect.objectContaining({ method: "GET" }),
        )
        expect(clickSpy).toHaveBeenCalled()
      } finally {
        clickSpy.mockRestore()
        restoreUrl()
      }
    })
  })

  describe("downloadSharedPhotosFromShareToken", () => {
    it("GET manifest e descarrega imagem no desktop", async () => {
      const restoreUrl = stubUrlObjectApi()
      const imgBlob = new Blob(["x"], { type: "image/jpeg" })
      ;(global.fetch as jest.Mock)
        .mockResolvedValueOnce({
          ok: true,
          json: () =>
            Promise.resolve({
              photos: [{ photo_id: "ph-99", download_url: "https://cdn.com/a.jpg" }],
            }),
        })
        .mockResolvedValueOnce({
          ok: true,
          blob: () => Promise.resolve(imgBlob),
        })
      const clickSpy = jest.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {})
      try {
        await downloadSharedPhotosFromShareToken("jwt-share-token")
        expect(global.fetch).toHaveBeenNthCalledWith(
          1,
          expect.stringContaining("/api/photos/share-download-manifest?token="),
          expect.objectContaining({ method: "GET" }),
        )
        expect(clickSpy).toHaveBeenCalled()
      } finally {
        clickSpy.mockRestore()
        restoreUrl()
      }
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
