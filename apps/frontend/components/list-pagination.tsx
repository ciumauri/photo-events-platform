'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';
import {
  LIST_PAGE_SIZE_OPTIONS,
  clampPage,
  totalPages,
  type ListPageSize,
} from '@/lib/pagination';
import { ChevronsLeft, ChevronsRight, ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';

type ListPaginationProps = {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (pageSize: ListPageSize) => void;
  isLoading?: boolean;
  className?: string;
  itemLabel?: string;
};

export function ListPagination({
  page,
  pageSize,
  total,
  onPageChange,
  onPageSizeChange,
  isLoading = false,
  className,
  itemLabel = 'itens',
}: ListPaginationProps) {
  const pages = totalPages(total, pageSize);
  const [pageInput, setPageInput] = useState(String(page));

  useEffect(() => {
    setPageInput(String(page));
  }, [page]);

  if (total <= 0) return null;

  const rangeStart = (page - 1) * pageSize + 1;
  const rangeEnd = Math.min(page * pageSize, total);

  const commitPageInput = () => {
    const parsed = parseInt(pageInput, 10);
    const next = clampPage(parsed, total, pageSize);
    setPageInput(String(next));
    if (next !== page) onPageChange(next);
  };

  return (
    <nav
      className={cn(
        'mt-6 flex flex-col gap-4 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between',
        className
      )}
      aria-label="Paginação da listagem"
    >
      <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
        {onPageSizeChange ? (
          <div className="flex items-center gap-2">
            <span>Linhas por página</span>
            <Select
              value={String(pageSize)}
              onValueChange={(v) => onPageSizeChange(Number(v) as ListPageSize)}
            >
              <SelectTrigger className="h-9 w-20">
                <span>{pageSize}</span>
              </SelectTrigger>
              <SelectContent>
                {LIST_PAGE_SIZE_OPTIONS.map((size) => (
                  <SelectItem key={size} value={String(size)}>
                    {size}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        ) : null}
        <span>
          {rangeStart.toLocaleString('pt-BR')}–{rangeEnd.toLocaleString('pt-BR')} de{' '}
          {total.toLocaleString('pt-BR')} {itemLabel}
        </span>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-end">
        <span className="text-sm text-muted-foreground">Página</span>
        <Input
          type="number"
          min={1}
          max={pages}
          value={pageInput}
          onChange={(e) => setPageInput(e.target.value)}
          onBlur={commitPageInput}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              commitPageInput();
            }
          }}
          className="h-9 w-16 text-center"
          aria-label="Número da página"
        />
        <span className="text-sm text-muted-foreground">de {pages.toLocaleString('pt-BR')}</span>

        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="h-9 w-9"
            disabled={page <= 1 || isLoading}
            onClick={() => onPageChange(1)}
            aria-label="Primeira página"
          >
            <ChevronsLeft className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="h-9 w-9"
            disabled={page <= 1 || isLoading}
            onClick={() => onPageChange(page - 1)}
            aria-label="Página anterior"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="h-9 w-9"
            disabled={page >= pages || isLoading}
            onClick={() => onPageChange(page + 1)}
            aria-label="Próxima página"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="h-9 w-9"
            disabled={page >= pages || isLoading}
            onClick={() => onPageChange(pages)}
            aria-label="Última página"
          >
            <ChevronsRight className="h-4 w-4" />
          </Button>
          {isLoading ? (
            <Loader2 className="ml-1 h-4 w-4 animate-spin text-muted-foreground" aria-hidden />
          ) : null}
        </div>
      </div>
    </nav>
  );
}
