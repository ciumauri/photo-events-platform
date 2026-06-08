'use client';

import { Fragment, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useTheme } from 'next-themes';
import { toast } from '@/lib/utils/toast';
import { useAuth } from '@/lib/contexts/auth-context';
import { useCart } from '@/lib/contexts/cart-context';
import { deleteAccount } from '@/lib/api/auth';
import { navigateToCheckout, navigateToHome } from '@/lib/window-navigation';
import type { Album } from '@/lib/types';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { CartSidebar } from '@/components/cart-sidebar';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { SiteLogo } from '@/components/site-logo';
import { ALBUMS_HOME_PATH } from '@/lib/routes';
import { PAGE_CONTENT_MAX_CLASS, PAGE_GUTTER_CLASS } from '@/lib/page-layout';
import {
  LogOut,
  LayoutDashboard,
  Sun,
  Moon,
  Shield,
  FolderOpen,
  UserX,
  CreditCard,
  ImageIcon,
  Upload,
  Calendar,
  ClipboardList,
} from 'lucide-react';

const navLinkClass =
  'shrink-0 whitespace-nowrap rounded-full px-1.5 py-1 text-xs font-normal transition-colors xl:text-sm';

/** Mesmo padrão do busca/filtros/chips da home (rounded-full). */
const headerPillClass = 'rounded-full!';

/** Hover unificado: ghost no header (Carrinho, Entrar, avatar, tema). */
function headerGhostHoverClass(onHeroOverlay: boolean) {
  return cn(
    'hover:text-brand',
    onHeroOverlay && 'text-white/90 hover:bg-white/10 hover:text-white'
  );
}

function HeaderNavSeparator({ onHeroOverlay = false }: { onHeroOverlay?: boolean }) {
  return (
    <span
      className={cn(
        'shrink-0 select-none px-0.5 text-sm font-light leading-none',
        onHeroOverlay ? 'text-white/40' : 'text-muted-foreground/45'
      )}
      aria-hidden
    >
      |
    </span>
  );
}

function HeaderNavLink({
  href,
  label,
  className,
  onClick,
  onHeroOverlay = false,
}: {
  href: string;
  label: string;
  className?: string;
  onClick?: () => void;
  onHeroOverlay?: boolean;
}) {
  return (
    <Link
      href={href}
      title={label}
      onClick={onClick}
      className={cn(
        navLinkClass,
        onHeroOverlay ? 'text-white/90' : 'text-muted-foreground',
        headerGhostHoverClass(onHeroOverlay),
        className
      )}
    >
      {label}
    </Link>
  );
}

/** Evita mismatch de hidratação: `resolvedTheme` só existe no cliente (next-themes). */
function ThemeToggleButton({
  className = 'h-9 w-9 shrink-0 rounded-full!',
  iconClassName = 'h-4 w-4',
}: {
  className?: string;
  iconClassName?: string;
}) {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className={className}
        aria-label="Alternar tema"
        suppressHydrationWarning
      >
        <Moon className={cn(iconClassName, 'opacity-60')} aria-hidden />
      </Button>
    );
  }

  const isDark = resolvedTheme === 'dark';
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className={className}
      aria-label={isDark ? 'Ativar tema claro' : 'Ativar tema escuro'}
      onClick={() => setTheme(isDark ? 'light' : 'dark')}
    >
      {isDark ? <Sun className={iconClassName} /> : <Moon className={iconClassName} />}
    </Button>
  );
}

export function Header() {
  const [deleteAccountOpen, setDeleteAccountOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { theme, setTheme } = useTheme();
  const { user, logout, isLoading } = useAuth();
  const { cart, cartOpen, setCartOpen, cartCount, removeFromCart, cartTotal } = useCart();

  const userRole = user?.role?.toUpperCase()
  const isLoggedIn = !!user;
  const isPhotographer = userRole === 'PHOTOGRAPHER';
  const isAdmin = userRole === 'ADMIN';
  /** Menu de perfil com tema e álbuns (fotógrafo e admin). */
  const showPhotographerStyleProfile = isPhotographer || isAdmin;
  const hasAiAccess = user?.plan != null && user.plan !== 'FREE';
  const userName = user?.email?.split('@')[0] || '';
  const profileImageUrl = user?.badge_image_url || user?.avatar || undefined;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleCheckout = () => {
    if (cart.length === 0) {
      toast.error('Carrinho vazio', {
        description: 'Adicione fotos ao carrinho antes de finalizar a compra.',
      });
      return;
    }

    const albumsMap = new Map<string, { album: Album; photoIds: string[] }>();

    cart.forEach((item) => {
      const albumId = item.album.id;
      if (!albumsMap.has(albumId)) {
        albumsMap.set(albumId, { album: item.album, photoIds: [] });
      }
      albumsMap.get(albumId)!.photoIds.push(item.photo.id);
    });

    if (albumsMap.size === 1) {
      const [albumId, { photoIds }] = Array.from(albumsMap.entries())[0];
      const itemsParam = photoIds.join(',');
      setCartOpen(false);
      navigateToCheckout(albumId, itemsParam);
    } else {
      const [albumId, { photoIds }] = Array.from(albumsMap.entries())[0];
      const itemsParam = photoIds.join(',');
      setCartOpen(false);
      navigateToCheckout(albumId, itemsParam);
      toast.info('Múltiplos álbuns', {
        description: 'Por enquanto, apenas o primeiro álbum será processado.',
      });
    }
  };

  const onHeroOverlay = !scrolled;

  const desktopNavItems = useMemo(() => {
    const items: { href: string; label: string; highlight?: boolean }[] = [
      { href: ALBUMS_HOME_PATH, label: 'Álbuns' },
      { href: '/photo-ai-tutorial', label: 'Melhorar com IA', highlight: true },
      { href: '/planos', label: 'Planos' },
    ];
    if (isPhotographer) {
      items.push({ href: '/dashboard', label: 'Dashboard' });
      items.push({ href: '/meus-albuns', label: 'Meus álbuns' });
      items.push({ href: '/meus-eventos', label: 'Meus eventos' });
      items.push({ href: '/albuns-para-enviar', label: 'Enviar fotos' });
      items.push({ href: '/eventos-disponiveis', label: 'Eventos' });
    } else {
      items.push({ href: '/minhas-fotos', label: 'Minhas Fotos' });
    }
    items.push({ href: '/suporte', label: 'Suporte' });
    if (isAdmin) {
      items.push({ href: '/admin', label: 'Admin' });
    }
    return items;
  }, [isPhotographer, isAdmin]);

  return (
    <header
      className={cn(
        'fixed inset-x-0 top-0 z-50 overflow-x-hidden transition-[background-color,border-color,box-shadow,backdrop-filter]',
        scrolled
          ? 'border-b border-border bg-background/95 shadow-sm backdrop-blur supports-backdrop-filter:bg-background/80'
          : 'border-b border-transparent bg-transparent shadow-none backdrop-blur-none'
      )}
    >
      <div
        className={cn(
          'mx-auto flex h-17 w-full items-center gap-2 overflow-hidden sm:h-18 lg:h-20 lg:gap-3',
          PAGE_CONTENT_MAX_CLASS,
          PAGE_GUTTER_CLASS
        )}
      >
        <SiteLogo href={ALBUMS_HOME_PATH} priority size="header" />

        <div className="hidden min-w-0 flex-1 items-center justify-between gap-2 lg:flex xl:gap-4">
          <div className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden xl:gap-3">
            <HeaderNavSeparator onHeroOverlay={onHeroOverlay} />
            <nav
              className="flex min-w-0 flex-nowrap items-center gap-2 overflow-hidden xl:gap-3"
              aria-label="Principal"
            >
              {desktopNavItems.map((item, index) => (
                <Fragment key={item.href}>
                  {index > 0 ? <HeaderNavSeparator onHeroOverlay={onHeroOverlay} /> : null}
                  <HeaderNavLink
                    href={item.href}
                    label={item.label}
                    onHeroOverlay={onHeroOverlay}
                    className={
                      item.highlight
                        ? cn('font-semibold', onHeroOverlay ? 'text-white' : 'text-foreground')
                        : undefined
                    }
                  />
                </Fragment>
              ))}
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 xl:gap-3">
            <HeaderNavSeparator onHeroOverlay={onHeroOverlay} />
            <Button
              variant="ghost"
              size="sm"
              className={cn(
                headerPillClass,
                'relative h-9 shrink-0 px-3 text-xs xl:px-4 xl:text-sm',
                headerGhostHoverClass(onHeroOverlay)
              )}
              onClick={() => setCartOpen(true)}
              aria-label="Carrinho"
              title="Carrinho"
            >
              Carrinho
              {cartCount > 0 && (
                <Badge className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-brand p-0 text-xs text-white">
                  {cartCount}
                </Badge>
              )}
            </Button>

            {isLoggedIn ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    className={cn(
                      headerPillClass,
                      'relative h-9 w-9 shrink-0',
                      headerGhostHoverClass(onHeroOverlay)
                    )}
                  >
                    <Avatar className="h-9 w-9">
                      <AvatarImage src={profileImageUrl} alt={userName} />
                      <AvatarFallback className="bg-brand text-white">
                        {userName.charAt(0).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="w-56" align="end">
                  <div className="flex items-center gap-2 p-2">
                    <Avatar className="h-9 w-9 shrink-0">
                      <AvatarImage src={profileImageUrl} alt={userName} />
                      <AvatarFallback className="bg-brand text-sm text-white">
                        {userName.charAt(0).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex min-w-0 flex-col space-y-1 leading-none">
                      <p className="truncate font-medium">{userName}</p>
                    </div>
                  </div>
                  {showPhotographerStyleProfile ? (
                    <>
                      <DropdownMenuSeparator />
                      <div className="flex items-center justify-between px-2 py-1.5">
                        <div className="flex items-center gap-2">
                          {theme === 'dark' ? (
                            <Moon className="h-4 w-4" />
                          ) : (
                            <Sun className="h-4 w-4" />
                          )}
                          <span className="text-sm">Tema escuro</span>
                        </div>
                        <Switch
                          checked={theme === 'dark'}
                          onCheckedChange={(checked) => setTheme(checked ? 'dark' : 'light')}
                        />
                      </div>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem asChild>
                        <Link href="/dashboard" className="flex items-center">
                          <LayoutDashboard className="mr-2 h-4 w-4" />
                          Dashboard
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem asChild>
                        <Link href="/meus-albuns" className="flex items-center">
                          <FolderOpen className="mr-2 h-4 w-4" />
                          Meus álbuns
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem asChild>
                        <Link href="/meus-eventos" className="flex items-center">
                          <Calendar className="mr-2 h-4 w-4" />
                          Meus eventos
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem asChild>
                        <Link href="/eventos-disponiveis" className="flex items-center">
                          <Calendar className="mr-2 h-4 w-4" />
                          Eventos disponíveis
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem asChild>
                        <Link href="/minhas-inscricoes" className="flex items-center">
                          <ClipboardList className="mr-2 h-4 w-4" />
                          Minhas inscrições
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem asChild>
                        <Link href="/albuns-para-enviar" className="flex items-center">
                          <Upload className="mr-2 h-4 w-4" />
                          Enviar fotos
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem asChild>
                        <Link href="/planos" className="flex items-center">
                          <CreditCard className="mr-2 h-4 w-4" />
                          Planos
                        </Link>
                      </DropdownMenuItem>
                    </>
                  ) : (
                    <DropdownMenuItem asChild>
                      <Link href="/minhas-fotos" className="flex items-center">
                        <ImageIcon className="mr-2 h-4 w-4" />
                        Minhas Fotos
                      </Link>
                    </DropdownMenuItem>
                  )}
                  {isAdmin && (
                    <DropdownMenuItem asChild>
                      <Link href="/admin" className="flex items-center">
                        <Shield className="mr-2 h-4 w-4" />
                        Admin
                      </Link>
                    </DropdownMenuItem>
                  )}

                  {!isAdmin && (
                    <DropdownMenuItem onClick={() => setDeleteAccountOpen(true)}>
                      <UserX className="mr-2 h-4 w-4" />
                      Excluir minha conta
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuItem onClick={logout}>
                    <LogOut className="mr-2 h-4 w-4" />
                    Sair
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <div className="flex shrink-0 items-center gap-1.5 xl:gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  className={cn(
                    headerPillClass,
                    'h-9 shrink-0 px-4 text-xs xl:px-5 xl:text-sm',
                    headerGhostHoverClass(onHeroOverlay)
                  )}
                  asChild
                >
                  <Link href="/login">Entrar</Link>
                </Button>
                <Button
                  size="sm"
                  className={cn(
                    headerPillClass,
                    'h-9 shrink-0 border-brand bg-brand px-5 text-xs text-brand-foreground hover:bg-brand-hover hover:text-brand-foreground xl:px-6 xl:text-sm'
                  )}
                  asChild
                >
                  <Link href="/cadastro">Criar conta</Link>
                </Button>
                <ThemeToggleButton
                  className={cn(headerPillClass, 'h-9 w-9', headerGhostHoverClass(onHeroOverlay))}
                />
              </div>
            )}
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={deleteAccountOpen}
        onOpenChange={setDeleteAccountOpen}
        title="Excluir minha conta"
        description="Tem certeza? Sua conta será desativada e você não poderá mais fazer login. Por política de privacidade (LGPD), os dados são mantidos de forma anônima para fins legais e remarketing. Esta ação não pode ser desfeita."
        confirmText="Excluir conta"
        cancelText="Cancelar"
        variant="destructive"
        onConfirm={async () => {
          try {
            await deleteAccount();
            toast.success('Conta excluída');
            navigateToHome();
          } catch (e) {
            toast.error(e instanceof Error ? e.message : 'Erro ao excluir conta');
          }
        }}
      />

      <CartSidebar
        isOpen={cartOpen}
        onClose={() => setCartOpen(false)}
        items={cart}
        onRemoveItem={removeFromCart}
        onCheckout={handleCheckout}
      />
    </header>
  );
}
