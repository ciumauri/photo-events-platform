'use client';

import { useState, useEffect, useCallback } from 'react';
import { PageHero } from '@/components/page-hero';
import { PageShell } from '@/components/page-shell';
import { PAGE_MAIN_CLASS } from '@/lib/page-layout';
import { ProtectedRoute } from '@/components/protected-route';
import { ConfirmDialog } from '@/components/confirm-dialog';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { toast } from '@/lib/utils/toast';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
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
  Copy,
  Camera,
  User,
  CreditCard,
  FolderOpen,
  Wallet,
  Landmark,
  PiggyBank,
} from 'lucide-react';
import {
  adminListUsers,
  adminUpdateUserBlock,
  adminDeleteUser,
  adminGetStorageStats,
  adminGetStripeSettings,
  adminPatchStripeSettings,
  adminGetMercadoPagoSettings,
  adminPatchMercadoPagoSettings,
  adminGetPaymentRouting,
  adminPatchPaymentRouting,
  adminListAlbums,
  adminPatchAlbumVisibility,
  adminDeleteAlbum,
  adminGetFinanceSummary,
  adminListFinanceSales,
  adminListFinanceWithdrawals,
  adminListWithdrawalRequests,
  adminPatchWithdrawalRequest,
  type AdminUser,
  type AdminStorageStats,
  type AdminFinanceSummary,
  type AdminSaleRow,
  type AdminWithdrawalRow,
  type AdminWithdrawalRequestItem,
  type AdminUserRole,
  type AdminStripeSettings,
  type StripeMode,
  type MercadoPagoMode,
  type AdminMercadoPagoSettings,
  type PaymentRoutingProvider,
  type AdminAlbumItem,
  type AdminAlbumListResponse,
} from '@/lib/api/admin';
import type { UserPlan } from '@/lib/types';

const ROLE_LABELS: Record<AdminUserRole, string> = {
  CLIENT: 'Cliente',
  PHOTOGRAPHER: 'Fotógrafo',
  ADMIN: 'Administrador',
};

const PLAN_OPTIONS: { value: UserPlan; label: string }[] = [
  { value: 'FREE', label: 'Free' },
  { value: 'PRO', label: 'Pro' },
  { value: 'PRO_PLUS', label: 'Pro Plus' },
  { value: 'ENTERPRISE', label: 'Enterprise' },
];

export default function AdminPage() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [totalUsers, setTotalUsers] = useState(0);
  const [usersLoading, setUsersLoading] = useState(true);
  const [skip, setSkip] = useState(0);
  const [limit] = useState(20);
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [searchEmail, setSearchEmail] = useState('');
  const [searchEmailDebounced, setSearchEmailDebounced] = useState('');

  const [storage, setStorage] = useState<AdminStorageStats | null>(null);
  const [storageLoading, setStorageLoading] = useState(false);

  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [planUpdating, setPlanUpdating] = useState<string | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<AdminUser | null>(null);
  const [blockReasonOpen, setBlockReasonOpen] = useState<AdminUser | null>(null);
  const [blockReasonValue, setBlockReasonValue] = useState('');
  const [activeTab, setActiveTab] = useState<
    'users' | 'storage' | 'albums' | 'finance' | 'gateways'
  >('users');
  const [gatewaySubTab, setGatewaySubTab] = useState<'stripe' | 'mercado_pago'>('stripe');

  const [stripeLoading, setStripeLoading] = useState(false);
  const [stripeSaving, setStripeSaving] = useState(false);
  const [stripeForm, setStripeForm] = useState<{
    stripe_mode: StripeMode;
    stripe_live_publishable_key: string;
    stripe_test_publishable_key: string;
    stripe_live_secret: string;
    stripe_test_secret: string;
    stripe_live_webhook_secret: string;
    stripe_test_webhook_secret: string;
    commission_tiers_json: string;
  }>({
    stripe_mode: 'test',
    stripe_live_publishable_key: '',
    stripe_test_publishable_key: '',
    stripe_live_secret: '',
    stripe_test_secret: '',
    stripe_live_webhook_secret: '',
    stripe_test_webhook_secret: '',
    commission_tiers_json: '[]',
  });
  const [stripeMeta, setStripeMeta] = useState<Pick<
    AdminStripeSettings,
    | 'live_secret_configured'
    | 'test_secret_configured'
    | 'live_webhook_secret_configured'
    | 'test_webhook_secret_configured'
  > | null>(null);

  const [mpLoading, setMpLoading] = useState(false);
  const [mpSaving, setMpSaving] = useState(false);
  const [mpForm, setMpForm] = useState<{
    mp_mode: MercadoPagoMode;
    production_public_key: string;
    test_public_key: string;
    production_access_token: string;
    test_access_token: string;
    production_webhook_secret: string;
    test_webhook_secret: string;
  }>({
    mp_mode: 'test',
    production_public_key: '',
    test_public_key: '',
    production_access_token: '',
    test_access_token: '',
    production_webhook_secret: '',
    test_webhook_secret: '',
  });
  const [mpMeta, setMpMeta] = useState<Pick<
    AdminMercadoPagoSettings,
    | 'production_access_token_configured'
    | 'test_access_token_configured'
    | 'production_webhook_secret_configured'
    | 'test_webhook_secret_configured'
  > | null>(null);

  const [routingLoading, setRoutingLoading] = useState(false);
  const [routingSaving, setRoutingSaving] = useState(false);
  const [routingForm, setRoutingForm] = useState<{
    pix_provider: PaymentRoutingProvider;
    card_provider: PaymentRoutingProvider;
  }>({
    pix_provider: 'mercado_pago',
    card_provider: 'stripe',
  });

  const [albumsData, setAlbumsData] = useState<AdminAlbumListResponse | null>(null);
  const [albumsLoading, setAlbumsLoading] = useState(false);
  const [albumSearch, setAlbumSearch] = useState('');
  const [albumSearchDebounced, setAlbumSearchDebounced] = useState('');
  const [albumsSkip, setAlbumsSkip] = useState(0);
  const [albumsLimit] = useState(20);
  const [albumActionLoading, setAlbumActionLoading] = useState<string | null>(null);
  const [albumDeleteConfirm, setAlbumDeleteConfirm] = useState<AdminAlbumItem | null>(null);

  const [financeSummary, setFinanceSummary] = useState<AdminFinanceSummary | null>(null);
  const [financeSales, setFinanceSales] = useState<AdminSaleRow[]>([]);
  const [financeSalesTotal, setFinanceSalesTotal] = useState(0);
  const [financeSkip, setFinanceSkip] = useState(0);
  const [financeLimit] = useState(25);
  const [financeSearch, setFinanceSearch] = useState('');
  const [financeSearchDebounced, setFinanceSearchDebounced] = useState('');
  const [withdrawals, setWithdrawals] = useState<AdminWithdrawalRow[]>([]);
  const [withdrawalRequests, setWithdrawalRequests] = useState<AdminWithdrawalRequestItem[]>([]);
  const [wrStatusFilter, setWrStatusFilter] = useState<string>('');
  const [wrActionLoading, setWrActionLoading] = useState<string | null>(null);
  const [rejectDialogRow, setRejectDialogRow] = useState<AdminWithdrawalRequestItem | null>(null);
  const [rejectNotes, setRejectNotes] = useState('');
  const [financeLoading, setFinanceLoading] = useState(false);

  const loadUsers = useCallback(async () => {
    setUsersLoading(true);
    try {
      const res = await adminListUsers({
        skip,
        limit,
        role: roleFilter && roleFilter !== 'all' ? (roleFilter as AdminUserRole) : undefined,
        search_email: searchEmailDebounced || undefined,
      });
      setUsers(res.items);
      setTotalUsers(res.total);
    } catch (err) {
      toast.error('Erro ao carregar usuários', {
        description: err instanceof Error ? err.message : 'Tente novamente.',
      });
    } finally {
      setUsersLoading(false);
    }
  }, [skip, limit, roleFilter, searchEmailDebounced]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  // Debounce busca por email
  useEffect(() => {
    const t = setTimeout(() => setSearchEmailDebounced(searchEmail), 400);
    return () => clearTimeout(t);
  }, [searchEmail]);

  useEffect(() => {
    const t = setTimeout(() => setAlbumSearchDebounced(albumSearch), 400);
    return () => clearTimeout(t);
  }, [albumSearch]);

  useEffect(() => {
    const t = setTimeout(() => setFinanceSearchDebounced(financeSearch), 400);
    return () => clearTimeout(t);
  }, [financeSearch]);

  const loadFinance = useCallback(async () => {
    setFinanceLoading(true);
    try {
      const [sum, sales, wd, wrReq] = await Promise.all([
        adminGetFinanceSummary(),
        adminListFinanceSales({
          skip: financeSkip,
          limit: financeLimit,
          search: financeSearchDebounced || undefined,
        }),
        adminListFinanceWithdrawals({ skip: 0, limit: 100 }),
        adminListWithdrawalRequests({
          skip: 0,
          limit: 100,
          status: wrStatusFilter.trim() || undefined,
        }),
      ]);
      setFinanceSummary(sum);
      setFinanceSales(sales.items);
      setFinanceSalesTotal(sales.total);
      setWithdrawals(wd.items);
      setWithdrawalRequests(wrReq.items);
    } catch (err) {
      toast.error('Erro ao carregar financeiro', {
        description: err instanceof Error ? err.message : 'Tente novamente.',
      });
    } finally {
      setFinanceLoading(false);
    }
  }, [financeSkip, financeLimit, financeSearchDebounced, wrStatusFilter]);

  useEffect(() => {
    setFinanceSkip(0);
  }, [financeSearchDebounced]);

  useEffect(() => {
    if (activeTab !== 'finance') return;
    void loadFinance();
  }, [activeTab, loadFinance]);

  const loadAlbums = useCallback(async () => {
    setAlbumsLoading(true);
    try {
      const res = await adminListAlbums({
        skip: albumsSkip,
        limit: albumsLimit,
        search: albumSearchDebounced || undefined,
      });
      setAlbumsData(res);
    } catch (err) {
      toast.error('Erro ao carregar álbuns', {
        description: err instanceof Error ? err.message : 'Tente novamente.',
      });
    } finally {
      setAlbumsLoading(false);
    }
  }, [albumsSkip, albumsLimit, albumSearchDebounced]);

  const loadStripeSettings = useCallback(async () => {
    setStripeLoading(true);
    try {
      const data = await adminGetStripeSettings();
      setStripeMeta({
        live_secret_configured: data.live_secret_configured,
        test_secret_configured: data.test_secret_configured,
        live_webhook_secret_configured: data.live_webhook_secret_configured,
        test_webhook_secret_configured: data.test_webhook_secret_configured,
      });
      setStripeForm({
        stripe_mode: data.stripe_mode,
        stripe_live_publishable_key: data.stripe_live_publishable_key ?? '',
        stripe_test_publishable_key: data.stripe_test_publishable_key ?? '',
        stripe_live_secret: '',
        stripe_test_secret: '',
        stripe_live_webhook_secret: '',
        stripe_test_webhook_secret: '',
        commission_tiers_json: JSON.stringify(data.commission_tiers ?? [], null, 2),
      });
    } catch (err) {
      toast.error('Erro ao carregar Stripe', {
        description: err instanceof Error ? err.message : 'Tente novamente.',
      });
    } finally {
      setStripeLoading(false);
    }
  }, []);

  const loadPaymentRouting = useCallback(async () => {
    setRoutingLoading(true);
    try {
      const d = await adminGetPaymentRouting();
      setRoutingForm({
        pix_provider: d.pix_provider,
        card_provider: d.card_provider,
      });
    } catch (err) {
      toast.error('Erro ao carregar encaminhamento de pagamento', {
        description: err instanceof Error ? err.message : 'Tente novamente.',
      });
    } finally {
      setRoutingLoading(false);
    }
  }, []);

  const handleSavePaymentRouting = async () => {
    setRoutingSaving(true);
    try {
      await adminPatchPaymentRouting({
        pix_provider: routingForm.pix_provider,
        card_provider: routingForm.card_provider,
      });
      toast.success('Encaminhamento guardado');
      await loadPaymentRouting();
    } catch (err) {
      toast.error('Erro ao guardar', {
        description: err instanceof Error ? err.message : 'Tente novamente.',
      });
    } finally {
      setRoutingSaving(false);
    }
  };

  const loadMercadoPagoSettings = useCallback(async () => {
    setMpLoading(true);
    try {
      const data = await adminGetMercadoPagoSettings();
      setMpMeta({
        production_access_token_configured: data.production_access_token_configured,
        test_access_token_configured: data.test_access_token_configured,
        production_webhook_secret_configured: data.production_webhook_secret_configured,
        test_webhook_secret_configured: data.test_webhook_secret_configured,
      });
      setMpForm({
        mp_mode: data.mp_mode,
        production_public_key: data.production_public_key ?? '',
        test_public_key: data.test_public_key ?? '',
        production_access_token: '',
        test_access_token: '',
        production_webhook_secret: '',
        test_webhook_secret: '',
      });
    } catch (err) {
      toast.error('Erro ao carregar Mercado Pago', {
        description: err instanceof Error ? err.message : 'Tente novamente.',
      });
    } finally {
      setMpLoading(false);
    }
  }, []);

  const handleSaveMpSettings = async () => {
    setMpSaving(true);
    try {
      const body: Parameters<typeof adminPatchMercadoPagoSettings>[0] = {
        mp_mode: mpForm.mp_mode,
        production_public_key: mpForm.production_public_key.trim() || null,
        test_public_key: mpForm.test_public_key.trim() || null,
      };
      if (mpForm.production_access_token.trim())
        body.production_access_token = mpForm.production_access_token.trim();
      if (mpForm.test_access_token.trim()) body.test_access_token = mpForm.test_access_token.trim();
      if (mpForm.production_webhook_secret.trim())
        body.production_webhook_secret = mpForm.production_webhook_secret.trim();
      if (mpForm.test_webhook_secret.trim())
        body.test_webhook_secret = mpForm.test_webhook_secret.trim();
      await adminPatchMercadoPagoSettings(body);
      toast.success('Configuração Mercado Pago guardada');
      await loadMercadoPagoSettings();
    } catch (err) {
      toast.error('Erro ao guardar Mercado Pago', {
        description: err instanceof Error ? err.message : 'Tente novamente.',
      });
    } finally {
      setMpSaving(false);
    }
  };

  const handleSaveStripeSettings = async () => {
    let tiersParsed: AdminStripeSettings['commission_tiers'];
    try {
      tiersParsed = JSON.parse(
        stripeForm.commission_tiers_json
      ) as AdminStripeSettings['commission_tiers'];
      if (!Array.isArray(tiersParsed)) throw new Error('Faixas devem ser um array JSON.');
    } catch {
      toast.error('JSON de comissões inválido', {
        description: 'Corrija o formato das faixas (array de objetos).',
      });
      return;
    }
    setStripeSaving(true);
    try {
      const body: Parameters<typeof adminPatchStripeSettings>[0] = {
        stripe_mode: stripeForm.stripe_mode,
        stripe_live_publishable_key: stripeForm.stripe_live_publishable_key.trim() || null,
        stripe_test_publishable_key: stripeForm.stripe_test_publishable_key.trim() || null,
        commission_tiers: tiersParsed,
      };
      if (stripeForm.stripe_live_secret.trim())
        body.stripe_live_secret = stripeForm.stripe_live_secret.trim();
      if (stripeForm.stripe_test_secret.trim())
        body.stripe_test_secret = stripeForm.stripe_test_secret.trim();
      if (stripeForm.stripe_live_webhook_secret.trim())
        body.stripe_live_webhook_secret = stripeForm.stripe_live_webhook_secret.trim();
      if (stripeForm.stripe_test_webhook_secret.trim())
        body.stripe_test_webhook_secret = stripeForm.stripe_test_webhook_secret.trim();
      await adminPatchStripeSettings(body);
      toast.success('Configuração Stripe guardada');
      await loadStripeSettings();
    } catch (err) {
      toast.error('Erro ao guardar Stripe', {
        description: err instanceof Error ? err.message : 'Tente novamente.',
      });
    } finally {
      setStripeSaving(false);
    }
  };

  const loadStorage = useCallback(async () => {
    setStorageLoading(true);
    try {
      const data = await adminGetStorageStats();
      setStorage(data);
    } catch (err) {
      toast.error('Erro ao carregar estatísticas', {
        description: err instanceof Error ? err.message : 'Tente novamente.',
      });
    } finally {
      setStorageLoading(false);
    }
  }, []);

  const handleBlock = async (user: AdminUser, block: boolean, reason?: string) => {
    setActionLoading(user.id);
    try {
      await adminUpdateUserBlock(user.id, {
        is_blocked: block,
        block_reason: block ? reason?.trim() || null : null,
      });
      toast.success(block ? 'Usuário bloqueado' : 'Usuário desbloqueado', {
        description: block ? reason || 'Sem motivo informado.' : undefined,
      });
      setBlockReasonOpen(null);
      setBlockReasonValue('');
      await loadUsers();
    } catch (err) {
      toast.error('Erro ao atualizar bloqueio', {
        description: err instanceof Error ? err.message : 'Tente novamente.',
      });
    } finally {
      setActionLoading(null);
    }
  };

  const handlePlanChange = async (user: AdminUser, newPlan: UserPlan) => {
    if (user.plan === newPlan) return;
    setPlanUpdating(user.id);
    try {
      await adminUpdateUserBlock(user.id, { plan: newPlan });
      toast.success('Plano atualizado', {
        description: `${user.email} agora está no plano ${PLAN_OPTIONS.find((p) => p.value === newPlan)?.label ?? newPlan}.`,
      });
      await loadUsers();
    } catch (err) {
      toast.error('Erro ao alterar plano', {
        description: err instanceof Error ? err.message : 'Tente novamente.',
      });
    } finally {
      setPlanUpdating(null);
    }
  };

  const handleDelete = async (user: AdminUser) => {
    setActionLoading(user.id);
    try {
      await adminDeleteUser(user.id);
      toast.success('Usuário excluído', {
        description: `${user.email} foi removido e os dados relacionados em cascata.`,
      });
      setDeleteConfirm(null);
      await loadUsers();
    } catch (err) {
      toast.error('Erro ao excluir usuário', {
        description: err instanceof Error ? err.message : 'Tente novamente.',
      });
    } finally {
      setActionLoading(null);
    }
  };

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr);
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = String(d.getFullYear()).slice(-2);
    return `${day}/${month}/${year}`;
  };

  const formatBrl = (value: string | number) => {
    const n = typeof value === 'string' ? Number.parseFloat(value) : value;
    if (Number.isNaN(n)) return '—';
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(n);
  };

  const formatDateTimeBr = (iso: string) => {
    try {
      return new Intl.DateTimeFormat('pt-BR', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(iso));
    } catch {
      return iso;
    }
  };

  const handleCopyPixKey = async (pixKey: string) => {
    const value = pixKey.trim()
    if (!value) {
      toast.error("Chave PIX vazia")
      return
    }
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(value)
      } else {
        const textarea = document.createElement("textarea")
        textarea.value = value
        textarea.style.position = "fixed"
        textarea.style.opacity = "0"
        document.body.appendChild(textarea)
        textarea.select()
        document.execCommand("copy")
        document.body.removeChild(textarea)
      }
      toast.success("Chave PIX copiada")
    } catch {
      toast.error("Não foi possível copiar a chave PIX")
    }
  };

  const handleWithdrawalRequestPaid = async (row: AdminWithdrawalRequestItem) => {
    setWrActionLoading(row.id);
    try {
      await adminPatchWithdrawalRequest(row.id, { status: 'PAID' });
      toast.success('Pedido marcado como pago');
      await loadFinance();
    } catch (err) {
      toast.error('Erro ao atualizar', {
        description: err instanceof Error ? err.message : 'Tente novamente.',
      });
    } finally {
      setWrActionLoading(null);
    }
  };

  const handleWithdrawalRequestRejectSubmit = async () => {
    if (!rejectDialogRow) return;
    setWrActionLoading(rejectDialogRow.id);
    try {
      await adminPatchWithdrawalRequest(rejectDialogRow.id, {
        status: 'REJECTED',
        admin_notes: rejectNotes.trim() || null,
      });
      toast.success('Pedido recusado');
      setRejectDialogRow(null);
      setRejectNotes('');
      await loadFinance();
    } catch (err) {
      toast.error('Erro ao recusar', {
        description: err instanceof Error ? err.message : 'Tente novamente.',
      });
    } finally {
      setWrActionLoading(null);
    }
  };

  const totalPages = Math.ceil(totalUsers / limit);
  const currentPage = Math.floor(skip / limit) + 1;

  useEffect(() => {
    if (activeTab === 'storage' && storage === null && !storageLoading) {
      loadStorage();
    }
  }, [activeTab, storage, storageLoading, loadStorage]);

  useEffect(() => {
    if (activeTab === 'gateways') {
      void loadStripeSettings();
      void loadMercadoPagoSettings();
      void loadPaymentRouting();
    }
  }, [activeTab, loadStripeSettings, loadMercadoPagoSettings, loadPaymentRouting]);

  useEffect(() => {
    if (activeTab !== 'albums') return;
    setAlbumsSkip(0);
  }, [activeTab, albumSearchDebounced]);

  useEffect(() => {
    if (activeTab !== 'albums') return;
    void loadAlbums();
  }, [activeTab, albumsSkip, loadAlbums]);

  return (
    <ProtectedRoute allowedRoles={['ADMIN']}>
      <PageShell>
        <PageHero
          size="standard"
          title={
            <>
              Painel <span className="text-brand">Admin</span>
            </>
          }
          description="Usuários, armazenamento, álbuns, financeiro (caixa e comissão) e gateways (Stripe, Mercado Pago)."
        />

        <main className={`${PAGE_MAIN_CLASS} max-w-6xl`}>
          <Tabs
            value={activeTab}
            onValueChange={(v) =>
              setActiveTab(v as 'users' | 'storage' | 'albums' | 'finance' | 'gateways')
            }
            className="space-y-6"
          >
            <TabsList className="bg-secondary flex-wrap h-auto gap-1 py-1">
              <TabsTrigger value="users" className="gap-2">
                <Users className="h-4 w-4" />
                Usuários
              </TabsTrigger>
              <TabsTrigger value="storage" className="gap-2">
                <HardDrive className="h-4 w-4" />
                Armazenamento
              </TabsTrigger>
              <TabsTrigger value="albums" className="gap-2">
                <FolderOpen className="h-4 w-4" />
                Álbuns
              </TabsTrigger>
              <TabsTrigger value="finance" className="gap-2">
                <PiggyBank className="h-4 w-4" />
                Financeiro
              </TabsTrigger>
              <TabsTrigger value="gateways" className="gap-2">
                <Wallet className="h-4 w-4" />
                Gateways
              </TabsTrigger>
            </TabsList>

            <TabsContent value="users" className="space-y-6">
              <Card className="border-border bg-card">
                <CardHeader>
                  <CardTitle>Lista de usuários</CardTitle>
                  <CardDescription>
                    Filtre por papel ou email. Bloquear impede login; excluir remove o usuário e
                    dados em cascata.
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
                      <Select
                        value={roleFilter}
                        onValueChange={(v) => setRoleFilter(String(v ?? ''))}
                      >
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
                              <TableHead className="py-2 text-xs sm:text-sm whitespace-nowrap">
                                Papel
                              </TableHead>
                              <TableHead className="py-2 text-xs sm:text-sm whitespace-nowrap w-[90px] sm:w-[100px]">
                                Plano
                              </TableHead>
                              <TableHead className="py-2 text-xs sm:text-sm whitespace-nowrap">
                                Nick
                              </TableHead>
                              <TableHead className="py-2 text-xs sm:text-sm whitespace-nowrap">
                                Status
                              </TableHead>
                              <TableHead className="py-2 text-xs sm:text-sm whitespace-nowrap">
                                Cadastro
                              </TableHead>
                              <TableHead className="text-right py-2 text-xs sm:text-sm whitespace-nowrap">
                                Ações
                              </TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {users.length === 0 ? (
                              <TableRow className="border-border">
                                <TableCell
                                  colSpan={7}
                                  className="py-8 text-center text-muted-foreground"
                                >
                                  Nenhum usuário encontrado.
                                </TableCell>
                              </TableRow>
                            ) : (
                              users.map((user) => (
                                <TableRow key={user.id} className="border-border">
                                  <TableCell
                                    className="font-medium py-1.5 sm:py-2 px-2 sm:px-4 text-xs sm:text-sm max-w-[120px] sm:max-w-none truncate"
                                    title={user.email}
                                  >
                                    {user.email}
                                  </TableCell>
                                  <TableCell className="py-1.5 sm:py-2 px-2 sm:px-4">
                                    <Badge
                                      variant={user.role === 'ADMIN' ? 'default' : 'secondary'}
                                      className="text-[10px] sm:text-xs"
                                    >
                                      {ROLE_LABELS[user.role]}
                                    </Badge>
                                  </TableCell>
                                  <TableCell className="py-1.5 sm:py-2 px-2 sm:px-4 w-[90px] sm:w-[100px]">
                                    {user.role === 'ADMIN' ? (
                                      <span className="text-muted-foreground text-xs">—</span>
                                    ) : (
                                      <Select
                                        value={user.plan ?? 'FREE'}
                                        onValueChange={(value) =>
                                          handlePlanChange(user, value as UserPlan)
                                        }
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
                                        <SelectContent
                                          className="min-w-30 max-w-48"
                                          position="popper"
                                        >
                                          {PLAN_OPTIONS.map((opt) => (
                                            <SelectItem
                                              key={opt.value}
                                              value={opt.value}
                                              className="text-xs whitespace-nowrap"
                                            >
                                              {opt.label}
                                            </SelectItem>
                                          ))}
                                        </SelectContent>
                                      </Select>
                                    )}
                                  </TableCell>
                                  <TableCell
                                    className="text-muted-foreground py-1.5 sm:py-2 px-2 sm:px-4 text-xs sm:text-sm max-w-[80px] truncate"
                                    title={user.slug || undefined}
                                  >
                                    {user.slug || '—'}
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
                                      <p
                                        className="mt-0.5 max-w-[140px] sm:max-w-[200px] truncate text-[10px] sm:text-xs text-muted-foreground"
                                        title={user.block_reason}
                                      >
                                        {user.block_reason}
                                      </p>
                                    )}
                                  </TableCell>
                                  <TableCell className="text-muted-foreground text-xs sm:text-sm py-1.5 sm:py-2 px-2 sm:px-4 whitespace-nowrap">
                                    {user.created_at ? formatDate(user.created_at) : '-'}
                                  </TableCell>
                                  <TableCell className="text-right py-1.5 sm:py-2 px-2 sm:px-4">
                                    {user.role !== 'ADMIN' && (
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
                                                <span className="hidden sm:inline">
                                                  Desbloquear
                                                </span>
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
                                    {user.role === 'ADMIN' && (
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
                  {storageLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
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
                              <TableCell
                                colSpan={4}
                                className="py-8 text-center text-muted-foreground"
                              >
                                Nenhum fotógrafo com álbuns.
                              </TableCell>
                            </TableRow>
                          ) : (
                            storage.by_photographer.map((p) => (
                              <TableRow key={p.user_id} className="border-border">
                                <TableCell className="font-medium">{p.email}</TableCell>
                                <TableCell className="text-muted-foreground">
                                  {p.slug || '—'}
                                </TableCell>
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

            <TabsContent value="albums" className="space-y-6">
              <Card className="border-border bg-card">
                <CardHeader>
                  <CardTitle>Álbuns de todos os utilizadores</CardTitle>
                  <CardDescription>
                    Excluir aplica exclusão lógica (LGPD). Ocultar remove álbuns raiz da home e do
                    perfil do fotógrafo; em pastas, controla se aparecem dentro do álbum pai.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                    <div className="flex-1 space-y-2">
                      <Label htmlFor="album-search">
                        Buscar por nome do álbum ou email do fotógrafo
                      </Label>
                      <div className="relative">
                        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                          id="album-search"
                          type="search"
                          placeholder="ex: Casamento ou foto@..."
                          value={albumSearch}
                          onChange={(e) => setAlbumSearch(e.target.value)}
                          className="pl-9"
                        />
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => void loadAlbums()}
                    >
                      Atualizar
                    </Button>
                  </div>

                  {albumsLoading ? (
                    <div className="flex justify-center py-12">
                      <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                    </div>
                  ) : albumsData ? (
                    <>
                      <div className="overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0 rounded-md border border-border">
                        <Table className="min-w-[720px]">
                          <TableHeader>
                            <TableRow className="border-border">
                              <TableHead className="text-xs sm:text-sm">Álbum</TableHead>
                              <TableHead className="text-xs sm:text-sm">Fotógrafo</TableHead>
                              <TableHead className="text-xs sm:text-sm whitespace-nowrap">
                                Data
                              </TableHead>
                              <TableHead className="text-xs sm:text-sm">Listagem</TableHead>
                              <TableHead className="text-right text-xs sm:text-sm">Ações</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {albumsData.items.length === 0 ? (
                              <TableRow>
                                <TableCell
                                  colSpan={5}
                                  className="py-8 text-center text-muted-foreground"
                                >
                                  Nenhum álbum encontrado.
                                </TableCell>
                              </TableRow>
                            ) : (
                              albumsData.items.map((album) => {
                                const isFolder = Boolean(album.parent_album_id);
                                const isPubliclyVisible = isFolder
                                  ? album.status === 'PUBLISHED'
                                  : album.visible_in_public_list;
                                return (
                                  <TableRow key={album.id} className="border-border">
                                    <TableCell className="max-w-[200px]">
                                      <p
                                        className="truncate font-medium text-sm"
                                        title={album.name}
                                      >
                                        {album.name}
                                      </p>
                                      {isFolder ? (
                                        <Badge variant="outline" className="mt-1 text-[10px]">
                                          Pasta
                                        </Badge>
                                      ) : null}
                                    </TableCell>
                                    <TableCell className="text-xs sm:text-sm text-muted-foreground truncate max-w-[180px]">
                                      {album.photographer_email}
                                    </TableCell>
                                    <TableCell className="whitespace-nowrap text-xs sm:text-sm text-muted-foreground">
                                      {formatDate(album.date)}
                                    </TableCell>
                                    <TableCell>
                                      {isPubliclyVisible ? (
                                        <Badge variant="secondary">Visível</Badge>
                                      ) : (
                                        <Badge variant="outline">Oculto</Badge>
                                      )}
                                    </TableCell>
                                    <TableCell className="text-right">
                                      <div className="flex flex-wrap justify-end gap-1">
                                        <Button
                                          type="button"
                                          variant="outline"
                                          size="sm"
                                          className="h-8 text-xs"
                                          disabled={!!albumActionLoading}
                                          onClick={async () => {
                                            setAlbumActionLoading(album.id);
                                            try {
                                              await adminPatchAlbumVisibility(
                                                album.id,
                                                !isPubliclyVisible
                                              );
                                              toast.success(
                                                isPubliclyVisible
                                                  ? isFolder
                                                    ? 'Pasta oculta dentro do álbum'
                                                    : 'Álbum oculto da listagem pública'
                                                  : isFolder
                                                    ? 'Pasta visível dentro do álbum'
                                                    : 'Álbum visível na listagem pública'
                                              );
                                              await loadAlbums();
                                            } catch (err) {
                                              toast.error('Erro ao atualizar visibilidade', {
                                                description:
                                                  err instanceof Error
                                                    ? err.message
                                                    : 'Tente novamente.',
                                              });
                                            } finally {
                                              setAlbumActionLoading(null);
                                            }
                                          }}
                                        >
                                          {isPubliclyVisible ? 'Ocultar' : 'Mostrar'}
                                        </Button>
                                        <Button
                                          type="button"
                                          variant="outline"
                                          size="sm"
                                          className="h-8 w-8 p-0 text-destructive hover:text-destructive"
                                          disabled={!!albumActionLoading}
                                          onClick={() => setAlbumDeleteConfirm(album)}
                                        >
                                          <Trash2 className="h-4 w-4" />
                                        </Button>
                                      </div>
                                    </TableCell>
                                  </TableRow>
                                );
                              })
                            )}
                          </TableBody>
                        </Table>
                      </div>
                      {albumsData.total > albumsLimit ? (
                        <div className="flex items-center justify-between text-sm text-muted-foreground">
                          <span>
                            {albumsData.total} álbum(ns) · página{' '}
                            {Math.floor(albumsSkip / albumsLimit) + 1} de{' '}
                            {Math.max(1, Math.ceil(albumsData.total / albumsLimit))}
                          </span>
                          <div className="flex gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setAlbumsSkip(Math.max(0, albumsSkip - albumsLimit))}
                              disabled={albumsSkip === 0}
                            >
                              <ChevronLeft className="h-4 w-4" />
                              Anterior
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setAlbumsSkip(albumsSkip + albumsLimit)}
                              disabled={albumsSkip + albumsLimit >= albumsData.total}
                            >
                              Próxima
                              <ChevronRight className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      ) : null}
                    </>
                  ) : null}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="finance" className="space-y-6">
              {financeLoading && !financeSummary ? (
                <div className="flex justify-center py-16">
                  <Loader2 className="h-10 w-10 animate-spin text-muted-foreground" />
                </div>
              ) : (
                <>
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <Card className="border-border bg-card">
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm font-medium text-muted-foreground">
                          Valor pago pelos clientes (bruto)
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <p className="text-2xl font-bold">
                          {formatBrl(financeSummary?.total_gross_brl ?? 0)}
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          Soma dos pedidos concluídos na plataforma
                        </p>
                      </CardContent>
                    </Card>
                    <Card className="border-border bg-card">
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm font-medium text-muted-foreground">
                          Comissão da plataforma
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <p className="text-2xl font-bold text-brand">
                          {formatBrl(financeSummary?.total_platform_fee_brl ?? 0)}
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {financeSummary?.platform_fee_percent ?? '—'}% sobre o bruto (ganho
                          administrador)
                        </p>
                      </CardContent>
                    </Card>
                    <Card className="border-border bg-card">
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm font-medium text-muted-foreground">
                          Repasse aos fotógrafos (líquido)
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <p className="text-2xl font-bold">
                          {formatBrl(financeSummary?.total_photographer_net_brl ?? 0)}
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          Após desconto da comissão SaaS
                        </p>
                      </CardContent>
                    </Card>
                    <Card className="border-border bg-card">
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm font-medium text-muted-foreground">
                          Pedidos pagos
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <p className="text-2xl font-bold">
                          {financeSummary?.paid_orders_count ?? 0}
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          Transações com status pago
                        </p>
                      </CardContent>
                    </Card>
                  </div>

                  <Card className="border-border bg-card">
                    <CardHeader>
                      <CardTitle className="text-base">Volume bruto por gateway</CardTitle>
                      <CardDescription>
                        Mercado Pago / Stripe conforme registo no pedido
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      {financeSummary?.by_payment_provider &&
                      Object.keys(financeSummary.by_payment_provider).length > 0 ? (
                        <div className="flex flex-wrap gap-3">
                          {Object.entries(financeSummary.by_payment_provider).map(([k, v]) => (
                            <Badge
                              key={k}
                              variant="secondary"
                              className="gap-2 px-3 py-1.5 text-sm"
                            >
                              <span className="font-mono">{k}</span>
                              <span className="font-semibold">{formatBrl(v)}</span>
                            </Badge>
                          ))}
                        </div>
                      ) : (
                        <p className="text-sm text-muted-foreground">Sem dados por gateway.</p>
                      )}
                    </CardContent>
                  </Card>

                  <Card className="border-border bg-card">
                    <CardHeader>
                      <CardTitle>Todas as vendas</CardTitle>
                      <CardDescription>
                        Quem vendeu (fotógrafo), álbum, cliente, valores bruto / comissão / líquido
                        e IDs dos gateways.
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="relative max-w-md">
                        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                          placeholder="Álbum, email, UUID do pedido…"
                          value={financeSearch}
                          onChange={(e) => setFinanceSearch(e.target.value)}
                          className="pl-9"
                        />
                      </div>
                      <div className="overflow-x-auto rounded-md border border-border">
                        <Table>
                          <TableHeader>
                            <TableRow className="border-border">
                              <TableHead>Data</TableHead>
                              <TableHead>Álbum</TableHead>
                              <TableHead>Fotógrafo</TableHead>
                              <TableHead>Cliente</TableHead>
                              <TableHead className="text-right">Bruto</TableHead>
                              <TableHead className="text-right">Comissão</TableHead>
                              <TableHead className="text-right">Líquido foto</TableHead>
                              <TableHead>Gateway</TableHead>
                              <TableHead className="font-mono text-xs">Ref.</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {financeSales.length === 0 ? (
                              <TableRow className="border-border">
                                <TableCell
                                  colSpan={9}
                                  className="py-10 text-center text-muted-foreground"
                                >
                                  Nenhuma venda encontrada
                                </TableCell>
                              </TableRow>
                            ) : (
                              financeSales.map((row) => (
                                <TableRow key={row.order_id} className="border-border">
                                  <TableCell className="whitespace-nowrap text-sm">
                                    {formatDateTimeBr(row.created_at)}
                                  </TableCell>
                                  <TableCell className="max-w-[140px] truncate text-sm">
                                    {row.album_name}
                                  </TableCell>
                                  <TableCell className="max-w-[160px] truncate text-xs">
                                    {row.photographer_email}
                                  </TableCell>
                                  <TableCell className="max-w-[160px] truncate text-xs">
                                    {row.customer_email ?? '—'}
                                  </TableCell>
                                  <TableCell className="text-right text-sm">
                                    {formatBrl(row.gross_amount_brl)}
                                  </TableCell>
                                  <TableCell className="text-right text-sm text-brand">
                                    {formatBrl(row.platform_fee_brl)}
                                  </TableCell>
                                  <TableCell className="text-right text-sm">
                                    {formatBrl(row.photographer_net_brl)}
                                  </TableCell>
                                  <TableCell>
                                    <Badge variant="outline" className="font-mono text-xs">
                                      {row.payment_provider ?? '—'}
                                    </Badge>
                                  </TableCell>
                                  <TableCell className="max-w-[120px] truncate font-mono text-[11px]">
                                    {row.mercado_pago_payment_id
                                      ? `MP ${row.mercado_pago_payment_id}`
                                      : row.stripe_payment_intent_id
                                        ? row.stripe_payment_intent_id.slice(0, 16) + '…'
                                        : '—'}
                                  </TableCell>
                                </TableRow>
                              ))
                            )}
                          </TableBody>
                        </Table>
                      </div>
                      {financeSalesTotal > financeLimit ? (
                        <div className="flex items-center justify-between text-sm text-muted-foreground">
                          <span>
                            {financeSalesTotal} venda(s) · página{' '}
                            {Math.floor(financeSkip / financeLimit) + 1} de{' '}
                            {Math.max(1, Math.ceil(financeSalesTotal / financeLimit))}
                          </span>
                          <div className="flex gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() =>
                                setFinanceSkip(Math.max(0, financeSkip - financeLimit))
                              }
                              disabled={financeSkip === 0 || financeLoading}
                            >
                              <ChevronLeft className="h-4 w-4" />
                              Anterior
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setFinanceSkip(financeSkip + financeLimit)}
                              disabled={
                                financeSkip + financeLimit >= financeSalesTotal || financeLoading
                              }
                            >
                              Próxima
                              <ChevronRight className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      ) : null}
                    </CardContent>
                  </Card>

                  <Card className="border-border bg-card">
                    <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <CardTitle>Pedidos de saque PIX</CardTitle>
                        <CardDescription>
                          Solicitações dos fotógrafos: ao marcar como pago, regista-se o débito na
                          carteira e envia-se email ao fotógrafo. Recuse se não puder pagar
                          (opcional: motivo).
                        </CardDescription>
                      </div>
                      <div className="w-full sm:w-56 space-y-1">
                        <Label className="text-xs text-muted-foreground">Filtrar por estado</Label>
                        <Select
                          value={wrStatusFilter || '__all__'}
                          onValueChange={(v) => setWrStatusFilter(v === '__all__' ? '' : String(v))}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Todos" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="__all__">Todos</SelectItem>
                            <SelectItem value="PENDING">Pendentes</SelectItem>
                            <SelectItem value="PAID">Pagos</SelectItem>
                            <SelectItem value="REJECTED">Recusados</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="overflow-x-auto rounded-md border border-border">
                        <Table>
                          <TableHeader>
                            <TableRow className="border-border">
                              <TableHead>Data</TableHead>
                              <TableHead>Fotógrafo</TableHead>
                              <TableHead>Álbum</TableHead>
                              <TableHead className="text-right">Valor</TableHead>
                              <TableHead className="max-w-[180px]">Chave PIX</TableHead>
                              <TableHead>Estado</TableHead>
                              <TableHead className="text-right">Ações</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {withdrawalRequests.length === 0 ? (
                              <TableRow className="border-border">
                                <TableCell
                                  colSpan={7}
                                  className="py-10 text-center text-muted-foreground"
                                >
                                  Nenhum pedido neste filtro.
                                </TableCell>
                              </TableRow>
                            ) : (
                              withdrawalRequests.map((wr) => (
                                <TableRow key={wr.id} className="border-border">
                                  <TableCell className="whitespace-nowrap text-sm">
                                    {formatDateTimeBr(wr.created_at)}
                                  </TableCell>
                                  <TableCell className="max-w-[160px] truncate text-xs">
                                    {wr.photographer_email}
                                  </TableCell>
                                  <TableCell className="max-w-[140px] truncate text-sm">
                                    {wr.album_name}
                                  </TableCell>
                                  <TableCell className="text-right font-medium">
                                    {formatBrl(wr.amount_brl)}
                                  </TableCell>
                                  <TableCell className="max-w-[180px]">
                                    <div className="flex items-center gap-1">
                                      <span
                                        className="min-w-0 truncate font-mono text-[11px]"
                                        title={wr.pix_key_snapshot}
                                      >
                                        {wr.pix_key_snapshot}
                                      </span>
                                      <Button
                                        type="button"
                                        size="icon"
                                        variant="ghost"
                                        className="h-7 w-7 shrink-0"
                                        aria-label="Copiar chave PIX"
                                        title="Copiar chave PIX"
                                        onClick={() => void handleCopyPixKey(wr.pix_key_snapshot)}
                                      >
                                        <Copy className="h-3.5 w-3.5" />
                                      </Button>
                                    </div>
                                  </TableCell>
                                  <TableCell>
                                    <Badge
                                      variant={
                                        wr.status === 'PENDING'
                                          ? 'secondary'
                                          : wr.status === 'PAID'
                                            ? 'default'
                                            : 'outline'
                                      }
                                      className="text-xs"
                                    >
                                      {wr.status === 'PENDING'
                                        ? 'Pendente'
                                        : wr.status === 'PAID'
                                          ? 'Pago'
                                          : 'Recusado'}
                                    </Badge>
                                  </TableCell>
                                  <TableCell className="text-right">
                                    {wr.status === 'PENDING' ? (
                                      <div className="flex flex-wrap justify-end gap-1">
                                        <Button
                                          size="sm"
                                          variant="default"
                                          disabled={wrActionLoading === wr.id}
                                          onClick={() => void handleWithdrawalRequestPaid(wr)}
                                        >
                                          {wrActionLoading === wr.id ? (
                                            <Loader2 className="h-4 w-4 animate-spin" />
                                          ) : (
                                            'Pago'
                                          )}
                                        </Button>
                                        <Button
                                          size="sm"
                                          variant="outline"
                                          disabled={wrActionLoading === wr.id}
                                          onClick={() => {
                                            setRejectDialogRow(wr);
                                            setRejectNotes('');
                                          }}
                                        >
                                          Recusar
                                        </Button>
                                      </div>
                                    ) : (
                                      <span className="text-xs text-muted-foreground">
                                        {wr.processed_at ? formatDateTimeBr(wr.processed_at) : '—'}
                                      </span>
                                    )}
                                  </TableCell>
                                </TableRow>
                              ))
                            )}
                          </TableBody>
                        </Table>
                      </div>
                    </CardContent>
                  </Card>

                  <Dialog
                    open={!!rejectDialogRow}
                    onOpenChange={(open) => !open && setRejectDialogRow(null)}
                  >
                    <DialogContent className="border-border bg-card">
                      <DialogHeader>
                        <DialogTitle>Recusar pedido de saque</DialogTitle>
                        <DialogDescription>
                          O fotógrafo receberá um email com o estado REJECTED. Opcional: motivo
                          interno ou mensagem curta.
                        </DialogDescription>
                      </DialogHeader>
                      <div className="space-y-2 py-2">
                        <Label htmlFor="reject-notes">Observação (opcional)</Label>
                        <Textarea
                          id="reject-notes"
                          value={rejectNotes}
                          onChange={(e) => setRejectNotes(e.target.value)}
                          placeholder="Ex.: Chave PIX não confere ao titular"
                          rows={3}
                          className="resize-none"
                        />
                      </div>
                      <DialogFooter>
                        <Button variant="outline" onClick={() => setRejectDialogRow(null)}>
                          Cancelar
                        </Button>
                        <Button
                          variant="destructive"
                          disabled={wrActionLoading === rejectDialogRow?.id}
                          onClick={() => void handleWithdrawalRequestRejectSubmit()}
                        >
                          {wrActionLoading === rejectDialogRow?.id ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            'Confirmar recusa'
                          )}
                        </Button>
                      </DialogFooter>
                    </DialogContent>
                  </Dialog>

                  <Card className="border-border bg-card">
                    <CardHeader>
                      <CardTitle>Saques registados</CardTitle>
                      <CardDescription>
                        Débitos na carteira do fotógrafo após marcar pedidos PIX como pagos. Lista
                        técnica ( wallet_transactions tipo débito).
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="overflow-x-auto rounded-md border border-border">
                        <Table>
                          <TableHeader>
                            <TableRow className="border-border">
                              <TableHead>Data</TableHead>
                              <TableHead>Fotógrafo</TableHead>
                              <TableHead>Álbum</TableHead>
                              <TableHead className="text-right">Valor</TableHead>
                              <TableHead className="font-mono text-xs">Ref.</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {withdrawals.length === 0 ? (
                              <TableRow className="border-border">
                                <TableCell
                                  colSpan={5}
                                  className="py-10 text-center text-muted-foreground"
                                >
                                  Nenhum saque registado (tabela wallet_transactions tipo débito).
                                </TableCell>
                              </TableRow>
                            ) : (
                              withdrawals.map((w) => (
                                <TableRow key={w.id} className="border-border">
                                  <TableCell className="whitespace-nowrap text-sm">
                                    {formatDateTimeBr(w.created_at)}
                                  </TableCell>
                                  <TableCell className="max-w-[180px] truncate text-xs">
                                    {w.photographer_email}
                                  </TableCell>
                                  <TableCell className="max-w-[160px] truncate text-sm">
                                    {w.album_name}
                                  </TableCell>
                                  <TableCell className="text-right font-medium">
                                    {formatBrl(w.amount_brl)}
                                  </TableCell>
                                  <TableCell className="font-mono text-[11px]">
                                    {w.reference_id ?? '—'}
                                  </TableCell>
                                </TableRow>
                              ))
                            )}
                          </TableBody>
                        </Table>
                      </div>
                    </CardContent>
                  </Card>
                </>
              )}
            </TabsContent>

            <TabsContent value="gateways" className="space-y-6">
              <Card className="border-border bg-card">
                <CardHeader>
                  <CardTitle>Encaminhamento (checkout)</CardTitle>
                  <CardDescription>
                    Defina qual gateway processa o <strong className="text-foreground">PIX</strong>{' '}
                    e qual processa o <strong className="text-foreground">cartão</strong>. Podem ser
                    diferentes (ex.: PIX no Mercado Pago e cartão no Stripe) ou o mesmo em ambos.
                    Configure as chaves nas sub-abas abaixo.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  {routingLoading ? (
                    <div className="flex justify-center py-6">
                      <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                    </div>
                  ) : (
                    <>
                      <div className="grid gap-6 sm:grid-cols-2">
                        <div className="space-y-2">
                          <Label>PIX — recebe por</Label>
                          <Select
                            value={routingForm.pix_provider}
                            onValueChange={(v) =>
                              setRoutingForm((s) => ({
                                ...s,
                                pix_provider: v as PaymentRoutingProvider,
                              }))
                            }
                          >
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="none">Desligado</SelectItem>
                              <SelectItem value="mercado_pago">Mercado Pago</SelectItem>
                              <SelectItem value="stripe">Stripe</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-2">
                          <Label>Cartão — recebe por</Label>
                          <Select
                            value={routingForm.card_provider}
                            onValueChange={(v) =>
                              setRoutingForm((s) => ({
                                ...s,
                                card_provider: v as PaymentRoutingProvider,
                              }))
                            }
                          >
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="none">Desligado</SelectItem>
                              <SelectItem value="mercado_pago">Mercado Pago</SelectItem>
                              <SelectItem value="stripe">Stripe</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          onClick={() => void handleSavePaymentRouting()}
                          disabled={routingSaving}
                        >
                          {routingSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                          Guardar encaminhamento
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => void loadPaymentRouting()}
                        >
                          Recarregar
                        </Button>
                      </div>
                    </>
                  )}
                </CardContent>
              </Card>

              <Tabs
                value={gatewaySubTab}
                onValueChange={(v) => setGatewaySubTab(v as 'stripe' | 'mercado_pago')}
                className="space-y-6"
              >
                <TabsList className="bg-secondary flex-wrap h-auto gap-1 py-1 w-full sm:w-auto justify-start">
                  <TabsTrigger value="stripe" className="gap-2">
                    <CreditCard className="h-4 w-4" />
                    Stripe
                  </TabsTrigger>
                  <TabsTrigger value="mercado_pago" className="gap-2">
                    <Landmark className="h-4 w-4" />
                    Mercado Pago
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="stripe" className="mt-0 space-y-0">
                  <Card className="border-border bg-card">
                    <CardHeader>
                      <CardTitle>Stripe — chaves e ambiente</CardTitle>
                      <CardDescription>
                        Chaves de produção (<span className="font-mono text-xs">pk_live</span> /{' '}
                        <span className="font-mono text-xs">sk_live</span>) e de sandbox (
                        <span className="font-mono text-xs">pk_test</span> /{' '}
                        <span className="font-mono text-xs">sk_test</span>). Os segredos são
                        guardados cifrados na base (Fernet com a{' '}
                        <span className="font-mono text-xs">SECRET_KEY</span> da API). Escolha qual
                        ambiente está ativo para futuros pagamentos e Stripe Connect.
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-8">
                      {stripeLoading ? (
                        <div className="flex justify-center py-12">
                          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                        </div>
                      ) : (
                        <>
                          <div className="space-y-3">
                            <Label className="text-base font-medium">Modo ativo (pagamentos)</Label>
                            <p className="text-sm text-muted-foreground">
                              Sandbox usa carteira de teste; Produção usa dados reais.
                            </p>
                            <div className="flex flex-wrap items-center gap-2">
                              <div className="inline-flex rounded-lg border border-border bg-muted/40 p-1">
                                <Button
                                  type="button"
                                  size="sm"
                                  variant={stripeForm.stripe_mode === 'live' ? 'default' : 'ghost'}
                                  className={
                                    stripeForm.stripe_mode === 'live'
                                      ? 'bg-brand text-brand-foreground hover:bg-brand/90'
                                      : ''
                                  }
                                  onClick={() =>
                                    setStripeForm((s) => ({ ...s, stripe_mode: 'live' }))
                                  }
                                >
                                  Produção
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant={stripeForm.stripe_mode === 'test' ? 'default' : 'ghost'}
                                  className={
                                    stripeForm.stripe_mode === 'test'
                                      ? 'bg-brand text-brand-foreground hover:bg-brand/90'
                                      : ''
                                  }
                                  onClick={() =>
                                    setStripeForm((s) => ({ ...s, stripe_mode: 'test' }))
                                  }
                                >
                                  Sandbox (teste)
                                </Button>
                              </div>
                              <Badge variant="outline" className="font-mono text-xs">
                                Ativo: {stripeForm.stripe_mode === 'live' ? 'live' : 'test'}
                              </Badge>
                            </div>
                          </div>

                          <div className="grid gap-6 lg:grid-cols-2">
                            <div className="space-y-4 rounded-xl border border-border bg-card p-4">
                              <h3 className="font-semibold">Produção</h3>
                              <div className="space-y-2">
                                <Label htmlFor="stripe-pk-live">Chave pública (publishable)</Label>
                                <Input
                                  id="stripe-pk-live"
                                  className="font-mono text-xs sm:text-sm"
                                  autoComplete="off"
                                  value={stripeForm.stripe_live_publishable_key}
                                  onChange={(e) =>
                                    setStripeForm((s) => ({
                                      ...s,
                                      stripe_live_publishable_key: e.target.value,
                                    }))
                                  }
                                  placeholder="pk_live_..."
                                />
                              </div>
                              <div className="space-y-2">
                                <div className="flex items-center gap-2">
                                  <Label htmlFor="stripe-sk-live">Chave secreta (secret)</Label>
                                  {stripeMeta?.live_secret_configured ? (
                                    <Badge variant="secondary" className="text-xs">
                                      configurada
                                    </Badge>
                                  ) : null}
                                </div>
                                <Input
                                  id="stripe-sk-live"
                                  type="password"
                                  autoComplete="new-password"
                                  className="font-mono text-xs sm:text-sm"
                                  value={stripeForm.stripe_live_secret}
                                  onChange={(e) =>
                                    setStripeForm((s) => ({
                                      ...s,
                                      stripe_live_secret: e.target.value,
                                    }))
                                  }
                                  placeholder="Deixe em branco para manter a atual"
                                />
                              </div>
                              <div className="space-y-2">
                                <div className="flex items-center gap-2">
                                  <Label htmlFor="stripe-wh-live">Signing secret (webhook)</Label>
                                  {stripeMeta?.live_webhook_secret_configured ? (
                                    <Badge variant="secondary" className="text-xs">
                                      configurado
                                    </Badge>
                                  ) : null}
                                </div>
                                <Input
                                  id="stripe-wh-live"
                                  type="password"
                                  autoComplete="new-password"
                                  className="font-mono text-xs sm:text-sm"
                                  value={stripeForm.stripe_live_webhook_secret}
                                  onChange={(e) =>
                                    setStripeForm((s) => ({
                                      ...s,
                                      stripe_live_webhook_secret: e.target.value,
                                    }))
                                  }
                                  placeholder="whsec_... (opcional)"
                                />
                              </div>
                            </div>

                            <div className="space-y-4 rounded-xl border border-dashed border-brand/40 bg-brand/5 p-4">
                              <h3 className="font-semibold">Sandbox (teste)</h3>
                              <div className="space-y-2">
                                <Label htmlFor="stripe-pk-test">Chave pública (publishable)</Label>
                                <Input
                                  id="stripe-pk-test"
                                  className="font-mono text-xs sm:text-sm"
                                  autoComplete="off"
                                  value={stripeForm.stripe_test_publishable_key}
                                  onChange={(e) =>
                                    setStripeForm((s) => ({
                                      ...s,
                                      stripe_test_publishable_key: e.target.value,
                                    }))
                                  }
                                  placeholder="pk_test_..."
                                />
                              </div>
                              <div className="space-y-2">
                                <div className="flex items-center gap-2">
                                  <Label htmlFor="stripe-sk-test">Chave secreta (secret)</Label>
                                  {stripeMeta?.test_secret_configured ? (
                                    <Badge variant="secondary" className="text-xs">
                                      configurada
                                    </Badge>
                                  ) : null}
                                </div>
                                <Input
                                  id="stripe-sk-test"
                                  type="password"
                                  autoComplete="new-password"
                                  className="font-mono text-xs sm:text-sm"
                                  value={stripeForm.stripe_test_secret}
                                  onChange={(e) =>
                                    setStripeForm((s) => ({
                                      ...s,
                                      stripe_test_secret: e.target.value,
                                    }))
                                  }
                                  placeholder="sk_test_... (deixe em branco para manter)"
                                />
                              </div>
                              <div className="space-y-2">
                                <div className="flex items-center gap-2">
                                  <Label htmlFor="stripe-wh-test">Signing secret (webhook)</Label>
                                  {stripeMeta?.test_webhook_secret_configured ? (
                                    <Badge variant="secondary" className="text-xs">
                                      configurado
                                    </Badge>
                                  ) : null}
                                </div>
                                <Input
                                  id="stripe-wh-test"
                                  type="password"
                                  autoComplete="new-password"
                                  className="font-mono text-xs sm:text-sm"
                                  value={stripeForm.stripe_test_webhook_secret}
                                  onChange={(e) =>
                                    setStripeForm((s) => ({
                                      ...s,
                                      stripe_test_webhook_secret: e.target.value,
                                    }))
                                  }
                                  placeholder="whsec_... (opcional)"
                                />
                              </div>
                            </div>
                          </div>

                          <div className="space-y-2">
                            <Label htmlFor="stripe-tiers">
                              Faixas de comissão da plataforma (JSON)
                            </Label>
                            <p className="text-sm text-muted-foreground">
                              Volume de vendas acumulado do fotógrafo (BRL) e percentual retido pela
                              plataforma. Ordene do menor volume para o maior; percentuais costumam
                              descer quando as vendas sobem (ex.: 18% → 12% → 7%).
                            </p>
                            <Textarea
                              id="stripe-tiers"
                              className="min-h-[180px] font-mono text-xs sm:text-sm"
                              value={stripeForm.commission_tiers_json}
                              onChange={(e) =>
                                setStripeForm((s) => ({
                                  ...s,
                                  commission_tiers_json: e.target.value,
                                }))
                              }
                              spellCheck={false}
                            />
                          </div>

                          <div className="flex flex-wrap gap-2">
                            <Button
                              type="button"
                              onClick={() => void handleSaveStripeSettings()}
                              disabled={stripeSaving}
                            >
                              {stripeSaving ? (
                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                              ) : null}
                              Guardar configuração Stripe
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              onClick={() => void loadStripeSettings()}
                            >
                              Recarregar
                            </Button>
                          </div>
                        </>
                      )}
                    </CardContent>
                  </Card>
                </TabsContent>

                <TabsContent value="mercado_pago" className="mt-0 space-y-0">
                  <Card className="border-border bg-card">
                    <CardHeader>
                      <CardTitle>Mercado Pago — chaves e ambiente</CardTitle>
                      <CardDescription>
                        <span className="font-mono text-xs">Chave pública</span> e{' '}
                        <span className="font-mono text-xs">Access token</span> de produção e de
                        teste (credenciais do painel Mercado Pago). Os tokens e segredos de webhook
                        são armazenados cifrados na base (Fernet com a{' '}
                        <span className="font-mono text-xs">SECRET_KEY</span> da API). O modo ativo
                        define qual par de credenciais usar em integrações de pagamento.
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-8">
                      {mpLoading ? (
                        <div className="flex justify-center py-12">
                          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                        </div>
                      ) : (
                        <>
                          <div className="space-y-3">
                            <Label className="text-base font-medium">Modo ativo (pagamentos)</Label>
                            <p className="text-sm text-muted-foreground">
                              Teste usa credenciais de teste; Produção usa credenciais reais.
                            </p>
                            <div className="flex flex-wrap items-center gap-2">
                              <div className="inline-flex rounded-lg border border-border bg-muted/40 p-1">
                                <Button
                                  type="button"
                                  size="sm"
                                  variant={mpForm.mp_mode === 'production' ? 'default' : 'ghost'}
                                  className={
                                    mpForm.mp_mode === 'production'
                                      ? 'bg-brand text-brand-foreground hover:bg-brand/90'
                                      : ''
                                  }
                                  onClick={() =>
                                    setMpForm((s) => ({ ...s, mp_mode: 'production' }))
                                  }
                                >
                                  Produção
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant={mpForm.mp_mode === 'test' ? 'default' : 'ghost'}
                                  className={
                                    mpForm.mp_mode === 'test'
                                      ? 'bg-brand text-brand-foreground hover:bg-brand/90'
                                      : ''
                                  }
                                  onClick={() => setMpForm((s) => ({ ...s, mp_mode: 'test' }))}
                                >
                                  Teste
                                </Button>
                              </div>
                              <Badge variant="outline" className="font-mono text-xs">
                                Ativo: {mpForm.mp_mode}
                              </Badge>
                            </div>
                          </div>

                          <div className="grid gap-6 lg:grid-cols-2">
                            <div className="space-y-4 rounded-xl border border-border bg-card p-4">
                              <h3 className="font-semibold">Produção</h3>
                              <div className="space-y-2">
                                <Label htmlFor="mp-pk-prod">Chave pública</Label>
                                <Input
                                  id="mp-pk-prod"
                                  className="font-mono text-xs sm:text-sm"
                                  autoComplete="off"
                                  value={mpForm.production_public_key}
                                  onChange={(e) =>
                                    setMpForm((s) => ({
                                      ...s,
                                      production_public_key: e.target.value,
                                    }))
                                  }
                                  placeholder="APP_USR-... (public key de produção)"
                                />
                              </div>
                              <div className="space-y-2">
                                <div className="flex items-center gap-2">
                                  <Label htmlFor="mp-at-prod">Access token</Label>
                                  {mpMeta?.production_access_token_configured ? (
                                    <Badge variant="secondary" className="text-xs">
                                      configurado
                                    </Badge>
                                  ) : null}
                                </div>
                                <Input
                                  id="mp-at-prod"
                                  type="password"
                                  autoComplete="new-password"
                                  className="font-mono text-xs sm:text-sm"
                                  value={mpForm.production_access_token}
                                  onChange={(e) =>
                                    setMpForm((s) => ({
                                      ...s,
                                      production_access_token: e.target.value,
                                    }))
                                  }
                                  placeholder="Deixe em branco para manter o atual"
                                />
                              </div>
                              <div className="space-y-2">
                                <div className="flex items-center gap-2">
                                  <Label htmlFor="mp-wh-prod">Segredo do webhook (opcional)</Label>
                                  {mpMeta?.production_webhook_secret_configured ? (
                                    <Badge variant="secondary" className="text-xs">
                                      configurado
                                    </Badge>
                                  ) : null}
                                </div>
                                <Input
                                  id="mp-wh-prod"
                                  type="password"
                                  autoComplete="new-password"
                                  className="font-mono text-xs sm:text-sm"
                                  value={mpForm.production_webhook_secret}
                                  onChange={(e) =>
                                    setMpForm((s) => ({
                                      ...s,
                                      production_webhook_secret: e.target.value,
                                    }))
                                  }
                                  placeholder="se aplicável ao validar notificações"
                                />
                              </div>
                            </div>

                            <div className="space-y-4 rounded-xl border border-dashed border-brand/40 bg-brand/5 p-4">
                              <h3 className="font-semibold">Teste</h3>
                              <div className="space-y-2">
                                <Label htmlFor="mp-pk-test">Chave pública</Label>
                                <Input
                                  id="mp-pk-test"
                                  className="font-mono text-xs sm:text-sm"
                                  autoComplete="off"
                                  value={mpForm.test_public_key}
                                  onChange={(e) =>
                                    setMpForm((s) => ({ ...s, test_public_key: e.target.value }))
                                  }
                                  placeholder="TEST-... (chave pública de teste)"
                                />
                              </div>
                              <div className="space-y-2">
                                <div className="flex items-center gap-2">
                                  <Label htmlFor="mp-at-test">Access token (teste)</Label>
                                  {mpMeta?.test_access_token_configured ? (
                                    <Badge variant="secondary" className="text-xs">
                                      configurado
                                    </Badge>
                                  ) : null}
                                </div>
                                <Input
                                  id="mp-at-test"
                                  type="password"
                                  autoComplete="new-password"
                                  className="font-mono text-xs sm:text-sm"
                                  value={mpForm.test_access_token}
                                  onChange={(e) =>
                                    setMpForm((s) => ({ ...s, test_access_token: e.target.value }))
                                  }
                                  placeholder="Deixe em branco para manter o atual"
                                />
                              </div>
                              <div className="space-y-2">
                                <div className="flex items-center gap-2">
                                  <Label htmlFor="mp-wh-test">
                                    Segredo do webhook (teste, opcional)
                                  </Label>
                                  {mpMeta?.test_webhook_secret_configured ? (
                                    <Badge variant="secondary" className="text-xs">
                                      configurado
                                    </Badge>
                                  ) : null}
                                </div>
                                <Input
                                  id="mp-wh-test"
                                  type="password"
                                  autoComplete="new-password"
                                  className="font-mono text-xs sm:text-sm"
                                  value={mpForm.test_webhook_secret}
                                  onChange={(e) =>
                                    setMpForm((s) => ({
                                      ...s,
                                      test_webhook_secret: e.target.value,
                                    }))
                                  }
                                  placeholder="se aplicável"
                                />
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-wrap gap-2">
                            <Button
                              type="button"
                              onClick={() => void handleSaveMpSettings()}
                              disabled={mpSaving}
                            >
                              {mpSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                              Guardar Mercado Pago
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              onClick={() => void loadMercadoPagoSettings()}
                            >
                              Recarregar
                            </Button>
                          </div>
                        </>
                      )}
                    </CardContent>
                  </Card>
                </TabsContent>
              </Tabs>

              <Card className="border-border border-dashed bg-muted/20">
                <CardHeader>
                  <CardTitle className="text-base">Outros gateways</CardTitle>
                  <CardDescription>
                    Novas formas de pagamento (ex.: Pagar.me, Pix dedicado) poderão ser configuradas
                    nesta secção no futuro.
                  </CardDescription>
                </CardHeader>
              </Card>
            </TabsContent>
          </Tabs>
        </main>
      </PageShell>

      {/* Modal: motivo do bloqueio */}
      <Dialog
        open={!!blockReasonOpen}
        onOpenChange={(open) => {
          if (!open) {
            setBlockReasonOpen(null);
            setBlockReasonValue('');
          }
        }}
      >
        <DialogContent className="border-border bg-card sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Bloquear usuário</DialogTitle>
            <DialogDescription>
              O usuário não poderá fazer login enquanto estiver bloqueado. Informe o motivo
              (opcional).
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
                setBlockReasonOpen(null);
                setBlockReasonValue('');
              }}
            >
              Cancelar
            </Button>
            <Button
              variant="destructive"
              onClick={() =>
                blockReasonOpen && handleBlock(blockReasonOpen, true, blockReasonValue)
              }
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
            : ''
        }
        confirmText="Excluir"
        cancelText="Cancelar"
        variant="destructive"
        onConfirm={() => {
          if (deleteConfirm) return handleDelete(deleteConfirm);
        }}
      />

      <ConfirmDialog
        open={!!albumDeleteConfirm}
        onOpenChange={(open) => !open && setAlbumDeleteConfirm(null)}
        title="Excluir álbum"
        description={
          albumDeleteConfirm
            ? `Exclusão lógica do álbum «${albumDeleteConfirm.name}» (${albumDeleteConfirm.photographer_email}). Subpastas diretas também serão marcadas como excluídas.`
            : ''
        }
        confirmText="Excluir álbum"
        cancelText="Cancelar"
        variant="destructive"
        onConfirm={async () => {
          if (!albumDeleteConfirm) return;
          setAlbumActionLoading(albumDeleteConfirm.id);
          try {
            await adminDeleteAlbum(albumDeleteConfirm.id);
            toast.success('Álbum excluído (exclusão lógica)');
            setAlbumDeleteConfirm(null);
            await loadAlbums();
          } catch (err) {
            toast.error('Erro ao excluir álbum', {
              description: err instanceof Error ? err.message : 'Tente novamente.',
            });
          } finally {
            setAlbumActionLoading(null);
          }
        }}
      />
    </ProtectedRoute>
  );
}
