/**
 * Testes para lib/utils/toast.ts
 */
import { toast } from "@/lib/utils/toast"

const mockSuccess = jest.fn()
const mockError = jest.fn()
const mockInfo = jest.fn()
const mockWarning = jest.fn()
const mockPromise = jest.fn()

jest.mock("sonner", () => ({
  toast: {
    success: (...args: unknown[]) => mockSuccess(...args),
    error: (...args: unknown[]) => mockError(...args),
    info: (...args: unknown[]) => mockInfo(...args),
    warning: (...args: unknown[]) => mockWarning(...args),
    promise: (...args: unknown[]) => mockPromise(...args),
  },
}))

describe("lib/utils/toast", () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe("toast.success", () => {
    it("chama sonner com message e options quando options é objeto", () => {
      toast.success("Sucesso!", { description: "Detalhe", duration: 2000 })
      expect(mockSuccess).toHaveBeenCalledWith("Sucesso!", expect.objectContaining({
        description: "Detalhe",
        duration: 2000,
      }))
    })
    it("chama sonner com message e description/duration quando options é string", () => {
      toast.success("Ok", "Descrição")
      expect(mockSuccess).toHaveBeenCalledWith("Ok", expect.objectContaining({
        description: "Descrição",
        duration: 1000,
      }))
    })
    it("usa duration padrão 1000 quando não informado", () => {
      toast.success("Msg")
      expect(mockSuccess).toHaveBeenCalledWith("Msg", expect.objectContaining({
        duration: 1000,
      }))
    })
  })

  describe("toast.error", () => {
    it("chama sonner com duration 2000 por padrão", () => {
      toast.error("Erro")
      expect(mockError).toHaveBeenCalledWith("Erro", expect.objectContaining({
        duration: 2000,
      }))
    })
    it("aceita options como string (description)", () => {
      toast.error("Falha", "Detalhe do erro")
      expect(mockError).toHaveBeenCalledWith("Falha", expect.objectContaining({
        description: "Detalhe do erro",
        duration: 2000,
      }))
    })
  })

  describe("toast.info", () => {
    it("chama sonner com message e options", () => {
      toast.info("Info", { duration: 500 })
      expect(mockInfo).toHaveBeenCalledWith("Info", expect.objectContaining({
        duration: 500,
      }))
    })
    it("aceita options como string", () => {
      toast.info("Aviso", "Desc")
      expect(mockInfo).toHaveBeenCalledWith("Aviso", expect.objectContaining({
        description: "Desc",
        duration: 1000,
      }))
    })
  })

  describe("toast.warning", () => {
    it("chama sonner com duration 1500 por padrão", () => {
      toast.warning("Atenção")
      expect(mockWarning).toHaveBeenCalledWith("Atenção", expect.objectContaining({
        duration: 1500,
      }))
    })
  })

  describe("toast.promise", () => {
    it("chama sonner.promise com loading, success e error mapeados", () => {
      const promise = Promise.resolve("done")
      const messages = {
        loading: "Carregando...",
        success: "Concluído",
        error: "Falhou",
      }
      toast.promise(promise, messages)
      expect(mockPromise).toHaveBeenCalledWith(promise, {
        loading: "Carregando...",
        success: expect.any(Function),
        error: expect.any(Function),
      })
      const config = mockPromise.mock.calls[0][1]
      expect(config.success("data")).toBe("Concluído")
      expect(config.error(new Error("err"))).toBe("Falhou")
    })
    it("aceita success e error como funções", () => {
      const promise = Promise.resolve({ id: 1 })
      toast.promise(promise, {
        loading: "L...",
        success: (data) => `ID: ${data.id}`,
        error: (e) => (e as Error).message,
      })
      const config = mockPromise.mock.calls[0][1]
      expect(config.success({ id: 1 })).toBe("ID: 1")
      expect(config.error(new Error("custom"))).toBe("custom")
    })
  })
})
