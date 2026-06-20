'use client';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Loader2 } from 'lucide-react';

type AlbumPhotosPaginationProps = {
  page: number;
  total: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  isLoading?: boolean;
  placement?: 'top' | 'bottom';
};

export function AlbumPhotosPagination({
  page,
  total,
  pageSize,
  onPageChange,
  isLoading = false,
  placement = 'bottom',
}: AlbumPhotosPaginationProps) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  if (totalPages <= 1) return null;

  const rangeStart = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const rangeEnd = Math.min(page * pageSize, total);

  return (
    <nav
      className={cn(
        'flex flex-col items-center justify-between gap-3 sm:flex-row',
        placement === 'top' ? 'mb-3 border-b border-border pb-4' : 'mt-6 border-t border-border pt-4'
      )}
      aria-label="Paginação de fotos"
    >
      <p className="text-center text-sm text-muted-foreground sm:text-left">
        Exibindo {rangeStart.toLocaleString('pt-BR')}–{rangeEnd.toLocaleString('pt-BR')} de{' '}
        {total.toLocaleString('pt-BR')} fotos · Página {page} de {totalPages}
      </p>
      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="h-8 w-8 shrink-0"
          disabled={page <= 1 || isLoading}
          onClick={() => onPageChange(1)}
          aria-label="Primeira página"
        >
          <ChevronsLeft className="h-4 w-4" aria-hidden />
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={page <= 1 || isLoading}
          onClick={() => onPageChange(page - 1)}
        >
          <ChevronLeft className="mr-1 h-4 w-4" aria-hidden />
          Anterior
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={page >= totalPages || isLoading}
          onClick={() => onPageChange(page + 1)}
        >
          Próxima
          <ChevronRight className="ml-1 h-4 w-4" aria-hidden />
        </Button>
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="h-8 w-8 shrink-0"
          disabled={page >= totalPages || isLoading}
          onClick={() => onPageChange(totalPages)}
          aria-label="Última página"
        >
          <ChevronsRight className="h-4 w-4" aria-hidden />
        </Button>
        {isLoading ? (
          <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-label="Carregando página" />
        ) : null}
      </div>
    </nav>
  );
}
