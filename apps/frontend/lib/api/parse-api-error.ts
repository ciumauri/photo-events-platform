/** Extrai mensagem legível de erros FastAPI (string ou array de validação). */
export async function parseApiError(response: Response, fallback: string): Promise<string> {
  try {
    const data = await response.json()
    const { detail } = data as { detail?: unknown }
    if (typeof detail === "string") return detail
    if (Array.isArray(detail)) {
      const msgs = detail
        .map((item) => {
          if (item && typeof item === "object" && "msg" in item) {
            return String((item as { msg: unknown }).msg)
          }
          return null
        })
        .filter(Boolean)
      if (msgs.length) return msgs.join(". ")
    }
  } catch {
    // ignore
  }
  return fallback
}
