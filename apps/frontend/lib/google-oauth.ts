import { getApiBaseUrl } from "@/lib/api/config"

export type GoogleOAuthIntent = "login" | "register"
export type GoogleOAuthRole = "CLIENT" | "PHOTOGRAPHER"

const ROLE_KEY = "google_oauth_role"
const INTENT_KEY = "google_oauth_intent"

export function peekGoogleOAuthContext(): {
  role: GoogleOAuthRole | null
  intent: GoogleOAuthIntent
} {
  if (typeof window === "undefined") {
    return { role: null, intent: "login" }
  }
  const storedRole = sessionStorage.getItem(ROLE_KEY)
  const role =
    storedRole === "CLIENT" || storedRole === "PHOTOGRAPHER" ? storedRole : null
  const storedIntent = sessionStorage.getItem(INTENT_KEY)
  const intent: GoogleOAuthIntent = storedIntent === "register" ? "register" : "login"
  return { role, intent }
}

export function clearGoogleOAuthContext(): void {
  sessionStorage.removeItem(ROLE_KEY)
  sessionStorage.removeItem(INTENT_KEY)
}

export async function startGoogleOAuth(options?: {
  role?: GoogleOAuthRole
  intent?: GoogleOAuthIntent
}): Promise<void> {
  if (options?.role) {
    sessionStorage.setItem(ROLE_KEY, options.role)
  } else {
    sessionStorage.removeItem(ROLE_KEY)
  }
  sessionStorage.setItem(INTENT_KEY, options?.intent ?? "login")

  const apiUrl = getApiBaseUrl()
  const response = await fetch(`${apiUrl}/api/auth/google/authorization-url`)
  const data = (await response.json()) as { authorization_url?: string }

  if (!data.authorization_url) {
    throw new Error("Não foi possível obter a URL de autorização do Google")
  }

  window.location.href = data.authorization_url
}
