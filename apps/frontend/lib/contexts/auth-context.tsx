"use client"

import React, { createContext, useContext, useState, useEffect, ReactNode } from "react"
import { useRouter } from "next/navigation"
import { toast } from "@/lib/utils/toast"
import { login as apiLogin, logout as apiLogout, getStoredUser, getCurrentUser, isAuthenticated, type LoginData } from "@/lib/api/auth"
import type { User } from "@/lib/types"

interface AuthContextType {
  user: User | null
  isLoading: boolean
  isAuthenticated: boolean
  login: (data: LoginData) => Promise<void>
  logout: () => void
  refreshUser: () => Promise<void>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const router = useRouter()

  useEffect(() => {
    // Carregar usuário do localStorage na inicialização
    const storedUser = getStoredUser()
    if (storedUser && isAuthenticated()) {
      // Mapear para tipo User
      const user: User = {
        id: storedUser.id,
        email: storedUser.email,
        role: storedUser.role as User['role'],
        plan: storedUser.plan as User['plan'],
        slug: storedUser.slug ?? undefined,
        created_at: storedUser.created_at,
        badge_image_url: storedUser.badge_image_url ?? undefined,
      }
      setUser(user)
      // Verificar se token ainda é válido
      getCurrentUser()
        .then((currentUser) => {
          if (currentUser) {
            const mappedUser: User = {
              id: currentUser.id,
              email: currentUser.email,
              role: currentUser.role as User['role'],
              plan: currentUser.plan as User['plan'],
              slug: currentUser.slug ?? undefined,
              created_at: currentUser.created_at,
              badge_image_url: currentUser.badge_image_url ?? undefined,
            }
            setUser(mappedUser)
          } else {
            setUser(null)
          }
        })
        .catch(() => {
          setUser(null)
        })
        .finally(() => {
          setIsLoading(false)
        })
    } else {
      setIsLoading(false)
    }
  }, [])

  const login = async (data: LoginData) => {
    const authResponse = await apiLogin(data)
    // Mapear resposta da API para tipo User
    const user: User = {
      id: authResponse.user.id,
      email: authResponse.user.email,
      role: authResponse.user.role as User['role'],
      plan: authResponse.user.plan as User['plan'],
      slug: authResponse.user.slug ?? undefined,
    }
    setUser(user)
    // Extrair nome do email (parte antes do @)
    const userName = authResponse.user.email.split("@")[0]
    toast.success("Login realizado com sucesso!", {
      description: `Bem-vindo, ${userName}!`,
    })
    router.push("/")
  }

  const logout = () => {
    apiLogout()
    setUser(null)
    toast.info("Logout realizado", {
      description: "Você foi desconectado com sucesso.",
    })
    router.push("/")
  }

  const refreshUser = async () => {
    const currentUser = await getCurrentUser()
    if (currentUser) {
      const mappedUser: User = {
        id: currentUser.id,
        email: currentUser.email,
        role: currentUser.role as User['role'],
        plan: currentUser.plan as User['plan'],
        created_at: currentUser.created_at,
        slug: currentUser.slug ?? undefined,
        badge_image_url: currentUser.badge_image_url ?? undefined,
      }
      setUser(mappedUser)
    } else {
      setUser(null)
    }
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isAuthenticated: !!user,
        login,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider")
  }
  return context
}
