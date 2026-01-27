"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/lib/contexts/auth-context"
import { Loader2 } from "lucide-react"

interface ProtectedRouteProps {
  children: React.ReactNode
  /**
   * Roles permitidos para acessar a rota
   * Se não especificado, qualquer usuário autenticado pode acessar
   */
  allowedRoles?: Array<"CLIENT" | "PHOTOGRAPHER" | "ADMIN">
  /**
   * Se true, redireciona para login quando não autenticado
   * Se false, apenas não renderiza o conteúdo
   */
  redirectToLogin?: boolean
  /**
   * URL para redirecionar quando não autenticado (padrão: /login)
   */
  redirectTo?: string
}

/**
 * Componente para proteger rotas que requerem autenticação
 * 
 * @example
 * // Proteger rota para qualquer usuário autenticado
 * <ProtectedRoute>
 *   <MyPhotosPage />
 * </ProtectedRoute>
 * 
 * @example
 * // Proteger rota apenas para fotógrafos
 * <ProtectedRoute allowedRoles={["PHOTOGRAPHER"]}>
 *   <DashboardPage />
 * </ProtectedRoute>
 */
export function ProtectedRoute({
  children,
  allowedRoles,
  redirectToLogin = true,
  redirectTo = "/login",
}: ProtectedRouteProps) {
  const { user, isLoading, isAuthenticated } = useAuth()
  const router = useRouter()

  useEffect(() => {
    if (isLoading) return

    // Verificar se está autenticado
    if (!isAuthenticated || !user) {
      if (redirectToLogin) {
        router.push(redirectTo)
      }
      return
    }

    // Verificar roles se especificado
    if (allowedRoles && allowedRoles.length > 0) {
      const userRole = user.role?.toUpperCase()
      const hasPermission = allowedRoles.some(
        (role) => role.toUpperCase() === userRole
      )

      if (!hasPermission) {
        // Redirecionar para home se não tiver permissão
        router.push("/")
        return
      }
    }
  }, [user, isLoading, isAuthenticated, allowedRoles, redirectToLogin, redirectTo, router])

  // Mostrar loading enquanto verifica autenticação
  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  // Não renderizar se não estiver autenticado
  if (!isAuthenticated || !user) {
    return null
  }

  // Verificar roles se especificado
  if (allowedRoles && allowedRoles.length > 0) {
    const userRole = user.role?.toUpperCase()
    const hasPermission = allowedRoles.some(
      (role) => role.toUpperCase() === userRole
    )

    if (!hasPermission) {
      return null
    }
  }

  return <>{children}</>
}
