"use client"

import { useState, useEffect, useCallback } from "react"
import { Header } from "@/components/header"
import { ProtectedRoute } from "@/components/protected-route"
import { ConfirmDialog } from "@/components/confirm-dialog"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { toast } from "@/lib/utils/toast"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Users,
  HardDrive,
  Search,
  Loader2,
  Ban,
  CheckCircle,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Shield,
  Camera,
  User,
} from "lucide-react"
import {
  adminListUsers,
  adminUpdateUserBlock,
  adminDeleteUser,
  adminGetStorageStats,
  type AdminUser,
  type AdminStorageStats,
  type AdminUserRole,
} from "@/lib/api/admin"
import type { UserPlan } from "@/lib/types"

const ROLE_LABELS: Record<AdminUserRole, string> = {
  CLIENT: "Cliente",
  PHOTOGRAPHER: "Fotógrafo",
  ADMIN: "Administrador",
}

const PLAN_OPTIONS: { value: UserPlan; label: string }[] = [
  { value: "FREE", label: "Free" },
  { value: "PRO", label: "Pro" },
  { value: "PRO_PLUS", label: "Pro Plus" },
  { value: "ENTERPRISE", label: "Enterprise" },
]

export default function AdminPage() {
  const [users, setUsers] = useState<AdminUser[]>([])
  const [totalUsers, setTotalUsers] = useState(0)
  const [usersLoading, setUsersLoading] = useState(true)
  const [skip, setSkip] = useState(0)
  const [limit] = useState(20)
  const [roleFilter, setRoleFilter] = useState<string>("all")
  const [searchEmail, setSearchEmail] = useState("")
  const [searchEmailDebounced, setSearchEmailDebounced] = useState("")

  const [storage, setStorage] = useState<AdminStorageStats | null>(null)
  const [storageLoading, setStorageLoading] = useState(false)

  const [actionLoading, setActionLoading] = useState<string | null>(null)
  const [planUpdating, setPlanUpdating] = useState<string | null>(null)
  const [deleteConfirm, setDeleteConfirm] = useState<AdminUser | null>(null)
  const [blockReasonOpen, setBlockReasonOpen] = useState<AdminUser | null>(null)
  const [blockReasonValue, setBlockReasonValue] = useState("")
  const [activeTab, setActiveTab] = useState<"users" | "storage">("users")

  const loadUsers = useCallback(async () => {
    setUsersLoading(true)
    try {
      const res = await adminListUsers({
        skip,
        limit,
        role: roleFilter && roleFilter !== "all" ? (roleFilter as AdminUserRole) : undefined,
        search_email: searchEmailDebounced || undefined,
      })
      setUsers(res.items)
      setTotalUsers(res.total)
    } catch (err) {
      toast.error("Erro ao carregar usuários", {
        description: err instanceof Error ? err.message : "Tente novamente.",
      })
    } finally {
      setUsersLoading(false)
    }
  }, [skip, limit, roleFilter, searchEmailDebounced])

  useEffect(() => {
    loadUsers()
  }, [loadUsers])

  // Debounce busca por email
  useEffect(() => {
    const t = setTimeout(() => setSearchEmailDebounced(searchEmail), 400)
    return () => clearTimeout(t)
  }, [searchEmail])

  const loadStorage = useCallback(async () => {
    setStorageLoading(true)
    try {
      const data = await adminGetStorageStats()
      setStorage(data)
    } catch (err) {
      toast.error("Erro ao carregar estatísticas", {
        description: err instanceof Error ? err.message : "Tente novamente.",
      })
    } finally {
      setStorageLoading(false)
    }
  }, [])

  const handleBlock = async (user: AdminUser, block: boolean, reason?: string) => {
    setActionLoading(user.id)
    try {
      await adminUpdateUserBlock(user.id, {
        is_blocked: block,
        block_reason: block ? (reason?.trim() || null) : null,
      })
      toast.success(block ? "Usuário bloqueado" : "Usuário desbloqueado", {
        description: block ? reason || "Sem motivo informado." : undefined,
      })
      setBlockReasonOpen(null)
      setBlockReasonValue("")
      await loadUsers()
    } catch (err) {
      toast.error("Erro ao atualizar bloqueio", {
        description: err instanceof Error ? err.message : "Tente novamente.",
      })
    } finally {
      setActionLoading(null)
    }
  }

  const handlePlanChange = async (user: AdminUser, newPlan: UserPlan) => {
    if (user.plan === newPlan) return
    setPlanUpdating(user.id)
    try {
      await adminUpdateUserBlock(user.id, { plan: newPlan })
      toast.success("Plano atualizado", {
        description: `${user.email} agora está no plano ${PLAN_OPTIONS.find((p) => p.value === newPlan)?.label ?? newPlan}.`,
      })
      await loadUsers()
    } catch (err) {
      toast.error("Erro ao alterar plano", {
        description: err instanceof Error ? err.message : "Tente novamente.",
      })
    } finally {
      setPlanUpdating(null)
    }
  }

  const handleDelete = async (user: AdminUser) => {
    setActionLoading(user.id)
    try {
      await adminDeleteUser(user.id)
      toast.success("Usuário excluído", {
        description: `${user.email} foi removido e os dados relacionados em cascata.`,
      })
      setDeleteConfirm(null)
      await loadUsers()
    } catch (err) {
      toast.error("Erro ao excluir usuário", {
        description: err instanceof Error ? err.message : "Tente novamente.",
      })
    } finally {
      setActionLoading(null)
    }
  }

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr)
    const day = String(d.getDate()).padStart(2, "0")
    const month = String(d.getMonth() + 1).padStart(2, "0")
    const year = String(d.getFullYear()).slice(-2)
    return `${day}/${month}/${year}`
  }

  const totalPages = Math.ceil(totalUsers / limit)
  const currentPage = Math.floor(skip / limit) + 1

  useEffect(() => {
    if (activeTab === "storage" && storage === null && !storageLoading) {
      loadStorage()
    }
  }, [activeTab, storage, storageLoading, loadStorage])

  return (
    <ProtectedRoute allowedRoles={["ADMIN"]}>
      <div className="flex min-h-screen flex-col bg-background">
        <Header />

        <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
          <div className="mb-8">
            <h1 className="flex items-center gap-2 text-2xl font-bold sm:text-3xl">
              <Shield className="h-8 w-8 text-purple-500" />
              Painel Admin
            </h1>
            <p className="mt-1 text-muted-foreground">
              Gerenciar usuários, bloqueios e ver estatísticas de armazenamento
            </p>
          </div>

          <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as "users" | "storage")} className="space-y-6">
            <TabsList className="bg-secondary">
              <TabsTrigger value="users" className="gap-2">
                <Users className="h-4 w-4" />
                Usuários
              </TabsTrigger>
              <TabsTrigger value="storage" className="gap-2">
                <HardDrive className="h-4 w-4" />
                Armazenamento
              </TabsTrigger>
            </TabsList>

            <TabsContent value="users" className="space-y-6">
              <Card className="border-border bg-card">
                <CardHeader>
                  <CardTitle>Lista de usuários</CardTitle>
                  <CardDescription>
                    Filtre por papel ou email. Bloquear impede login; excluir remove o usuário e dados em cascata.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
                    <div className="flex-1 space-y-2">
                      <Label htmlFor="search-email">Buscar por email</Label>
                      <div className="relative">
                        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                          id="search-email"
                          type="search"
                          placeholder="ex: usuario@email.com"
                          value={searchEmail}
                          onChange={(e) => setSearchEmail(e.target.value)}
                          className="pl-9"
                        />
                      </div>
                    </div>
                    <div className="w-full space-y-2 sm:w-48">
                      <Label>Papel</Label>
                      <Select value={roleFilter} onValueChange={(v) => setRoleFilter(String(v ?? ""))}>
                        <SelectTrigger>
                          <SelectValue placeholder="Todos" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">Todos</SelectItem>
                          <SelectItem value="CLIENT">{ROLE_LABELS.CLIENT}</SelectItem>
                          <SelectItem value="PHOTOGRAPHER">{ROLE_LABELS.PHOTOGRAPHER}</SelectItem>
                          <SelectItem value="ADMIN">{ROLE_LABELS.ADMIN}</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  {usersLoading ? (
                    <div className="flex items-center justify-center py-12">
                      <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                    </div>
                  ) : (
                    <>
                      <div className="overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0 rounded-md border border-border">
                        <Table className="min-w-[680px]">
                          <TableHeader>
                            <TableRow className="border-border">
                              <TableHead className="py-2 text-xs sm:text-sm">Email</TableHead>
                              <TableHead className="py-2 text-xs sm:text-sm whitespace-nowrap">Papel</TableHead>
                              <TableHead className="py-2 text-xs sm:text-sm whitespace-nowrap w-[90px] sm:w-[100px]">Plano</TableHead>
                              <TableHead className="py-2 text-xs sm:text-sm whitespace-nowrap">Nick</TableHead>
                              <TableHead className="py-2 text-xs sm:text-sm whitespace-nowrap">Status</TableHead>
                              <TableHead className="py-2 text-xs sm:text-sm whitespace-nowrap">Cadastro</TableHead>
                              <TableHead className="text-right py-2 text-xs sm:text-sm whitespace-nowrap">Ações</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {users.length === 0 ? (
                              <TableRow className="border-border">
                                <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">
                                  Nenhum usuário encontrado.
                                </TableCell>
                              </TableRow>
                            ) : (
                              users.map((user) => (
                                <TableRow key={user.id} className="border-border">
                                  <TableCell className="font-medium py-1.5 sm:py-2 px-2 sm:px-4 text-xs sm:text-sm max-w-[120px] sm:max-w-none truncate" title={user.email}>{user.email}</TableCell>
                                  <TableCell className="py-1.5 sm:py-2 px-2 sm:px-4">
                                    <Badge variant={user.role === "ADMIN" ? "default" : "secondary"} className="text-[10px] sm:text-xs">
                                      {ROLE_LABELS[user.role]}
                                    </Badge>
                                  </TableCell>
                                  <TableCell className="py-1.5 sm:py-2 px-2 sm:px-4 w-[90px] sm:w-[100px]">
                                    {user.role === "ADMIN" ? (
                                      <span className="text-muted-foreground text-xs">—</span>
                                    ) : (
                                      <Select
                                        value={user.plan ?? "FREE"}
                                        onValueChange={(value) => handlePlanChange(user, value as UserPlan)}
                                        disabled={!!planUpdating}
                                      >
                                        <SelectTrigger className="h-7 w-[90px] min-w-[90px] text-xs font-normal [&>span]:truncate">
                                          {planUpdating === user.id ? (
                                            <span className="flex items-center gap-1">
                                              <Loader2 className="h-3 w-3 shrink-0 animate-spin" />
                                              <SelectValue />
                                            </span>
                                          ) : (
                                            <SelectValue />
                                          )}
                                        </SelectTrigger>
                                        <SelectContent className="min-w-[7.5rem] max-w-[12rem]" align="start" position="popper">
                                          {PLAN_OPTIONS.map((opt) => (
                                            <SelectItem key={opt.value} value={opt.value} className="text-xs whitespace-nowrap">
                                              {opt.label}
                                            </SelectItem>
                                          ))}
                                        </SelectContent>
                                      </Select>
                                    )}
                                  </TableCell>
                                  <TableCell className="text-muted-foreground py-1.5 sm:py-2 px-2 sm:px-4 text-xs sm:text-sm max-w-[80px] truncate" title={user.slug || undefined}>
                                    {user.slug || "—"}
                                  </TableCell>
                                  <TableCell className="py-1.5 sm:py-2 px-2 sm:px-4">
                                    {user.is_blocked ? (
                                      <Badge variant="destructive">Bloqueado</Badge>
                                    ) : (
                                      <Badge variant="outline" className="text-muted-foreground">
                                        Ativo
                                      </Badge>
                                    )}
                                    {user.block_reason && (
                                      <p className="mt-0.5 max-w-[140px] sm:max-w-[200px] truncate text-[10px] sm:text-xs text-muted-foreground" title={user.block_reason}>
                                        {user.block_reason}
                                      </p>
                                    )}
                                  </TableCell>
                                  <TableCell className="text-muted-foreground text-xs sm:text-sm py-1.5 sm:py-2 px-2 sm:px-4 whitespace-nowrap">
                                    {user.created_at ? formatDate(user.created_at) : "-"}
                                  </TableCell>
                                  <TableCell className="text-right py-1.5 sm:py-2 px-2 sm:px-4">
                                    {user.role !== "ADMIN" && (
                                      <div className="flex justify-end gap-1 flex-wrap">
                                        {user.is_blocked ? (
                                          <Button
                                            variant="outline"
                                            size="sm"
                                            className="h-7 px-2 text-xs sm:px-3 sm:text-sm"
                                            onClick={() => handleBlock(user, false)}
                                            disabled={!!actionLoading}
                                          >
                                            {actionLoading === user.id ? (
                                              <Loader2 className="h-3.5 w-3.5 sm:h-4 sm:w-4 animate-spin" />
                                            ) : (
                                              <>
                                                <CheckCircle className="mr-1 h-3.5 w-3.5 sm:h-4 sm:w-4" />
                                                <span className="hidden sm:inline">Desbloquear</span>
                                              </>
                                            )}
                                          </Button>
                                        ) : (
                                          <Button
                                            variant="outline"
                                            size="sm"
                                            className="h-7 px-2 text-xs sm:px-3 sm:text-sm"
                                            onClick={() => setBlockReasonOpen(user)}
                                            disabled={!!actionLoading}
                                          >
                                            <Ban className="mr-1 h-3.5 w-3.5 sm:h-4 sm:w-4" />
                                            <span className="hidden sm:inline">Bloquear</span>
                                          </Button>
                                        )}
                                        <Button
                                          variant="outline"
                                          size="sm"
                                          className="h-7 w-7 p-0 text-destructive hover:text-destructive shrink-0"
                                          onClick={() => setDeleteConfirm(user)}
                                          disabled={!!actionLoading}
                                        >
                                          <Trash2 className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                                        </Button>
                                      </div>
                                    )}
                                    {user.role === "ADMIN" && (
                                      <span className="text-xs text-muted-foreground">—</span>
                                    )}
                                  </TableCell>
                                </TableRow>
                              ))
                            )}
                          </TableBody>
                        </Table>
                      </div>

                      {totalPages > 1 && (
                        <div className="flex items-center justify-between">
                          <p className="text-sm text-muted-foreground">
                            {totalUsers} usuário(s) · página {currentPage} de {totalPages}
                          </p>
                          <div className="flex gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setSkip(Math.max(0, skip - limit))}
                              disabled={skip === 0}
                            >
                              <ChevronLeft className="h-4 w-4" />
                              Anterior
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setSkip(skip + limit)}
                              disabled={skip + limit >= totalUsers}
                            >
                              Próxima
                              <ChevronRight className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="storage" className="space-y-6">
              <div className="flex justify-end">
                <Button variant="outline" size="sm" onClick={loadStorage} disabled={storageLoading}>
                  {storageLoading ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : null}
                  Atualizar
                </Button>
              </div>
              {storageLoading && !storage ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                </div>
              ) : storage ? (
                <>
                  <div className="grid gap-4 sm:grid-cols-3">
                    <Card className="border-border bg-card">
                      <CardHeader className="flex flex-row items-center justify-between pb-2">
                        <CardTitle className="text-sm font-medium text-muted-foreground">
                          Usuários
                        </CardTitle>
                        <User className="h-4 w-4 text-muted-foreground" />
                      </CardHeader>
                      <CardContent>
                        <p className="text-2xl font-bold">{storage.total_users}</p>
                      </CardContent>
                    </Card>
                    <Card className="border-border bg-card">
                      <CardHeader className="flex flex-row items-center justify-between pb-2">
                        <CardTitle className="text-sm font-medium text-muted-foreground">
                          Eventos
                        </CardTitle>
                        <Camera className="h-4 w-4 text-muted-foreground" />
                      </CardHeader>
                      <CardContent>
                        <p className="text-2xl font-bold">{storage.total_events}</p>
                      </CardContent>
                    </Card>
                    <Card className="border-border bg-card">
                      <CardHeader className="flex flex-row items-center justify-between pb-2">
                        <CardTitle className="text-sm font-medium text-muted-foreground">
                          Fotos
                        </CardTitle>
                        <HardDrive className="h-4 w-4 text-muted-foreground" />
                      </CardHeader>
                      <CardContent>
                        <p className="text-2xl font-bold">{storage.total_photos}</p>
                      </CardContent>
                    </Card>
                  </div>
                  <Card className="border-border bg-card">
                    <CardHeader>
                      <CardTitle>Por fotógrafo</CardTitle>
                      <CardDescription>
                        Álbuns e fotos por usuário com papel Fotógrafo
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <Table>
                        <TableHeader>
                          <TableRow className="border-border">
                            <TableHead>Email</TableHead>
                            <TableHead>Nick</TableHead>
                            <TableHead className="text-right">Eventos</TableHead>
                            <TableHead className="text-right">Fotos</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {storage.by_photographer.length === 0 ? (
                            <TableRow className="border-border">
                              <TableCell colSpan={4} className="py-8 text-center text-muted-foreground">
                                Nenhum fotógrafo com álbuns.
                              </TableCell>
                            </TableRow>
                          ) : (
                            storage.by_photographer.map((p) => (
                              <TableRow key={p.user_id} className="border-border">
                                <TableCell className="font-medium">{p.email}</TableCell>
                                <TableCell className="text-muted-foreground">{p.slug || "—"}</TableCell>
                                <TableCell className="text-right">{p.events_count}</TableCell>
                                <TableCell className="text-right">{p.photos_count}</TableCell>
                              </TableRow>
                            ))
                          )}
                        </TableBody>
                      </Table>
                    </CardContent>
                  </Card>
                </>
              ) : (
                <Card className="border-border bg-card">
                  <CardContent className="py-12 text-center text-muted-foreground">
                    Clique em &quot;Atualizar&quot; para carregar as estatísticas de armazenamento.
                  </CardContent>
                </Card>
              )}
            </TabsContent>
          </Tabs>
        </main>
      </div>

      {/* Modal: motivo do bloqueio */}
      <Dialog
        open={!!blockReasonOpen}
        onOpenChange={(open) => {
          if (!open) {
            setBlockReasonOpen(null)
            setBlockReasonValue("")
          }
        }}
      >
        <DialogContent className="border-border bg-card sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Bloquear usuário</DialogTitle>
            <DialogDescription>
              O usuário não poderá fazer login enquanto estiver bloqueado. Informe o motivo (opcional).
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 py-4">
            <Label htmlFor="block-reason">Motivo (opcional)</Label>
            <Input
              id="block-reason"
              placeholder="ex: Falta de pagamento"
              value={blockReasonValue}
              onChange={(e) => setBlockReasonValue(e.target.value)}
            />
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              onClick={() => {
                setBlockReasonOpen(null)
                setBlockReasonValue("")
              }}
            >
              Cancelar
            </Button>
            <Button
              variant="destructive"
              onClick={() => blockReasonOpen && handleBlock(blockReasonOpen, true, blockReasonValue)}
            >
              Bloquear
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal: confirmar exclusão */}
      <ConfirmDialog
        open={!!deleteConfirm}
        onOpenChange={(open) => !open && setDeleteConfirm(null)}
        title="Excluir usuário"
        description={
          deleteConfirm
            ? `Tem certeza que deseja excluir "${deleteConfirm.email}"? Esta ação remove o usuário e todos os dados relacionados (álbuns, fotos, pedidos) e não pode ser desfeita.`
            : ""
        }
        confirmText="Excluir"
        cancelText="Cancelar"
        variant="destructive"
        onConfirm={() => deleteConfirm && handleDelete(deleteConfirm)}
      />
    </ProtectedRoute>
  )
}
