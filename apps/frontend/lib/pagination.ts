export const DEFAULT_LIST_PAGE_SIZE = 24;

export const LIST_PAGE_SIZE_OPTIONS = [12, 24, 48] as const;

export type ListPageSize = (typeof LIST_PAGE_SIZE_OPTIONS)[number];

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  skip: number;
  limit: number;
}

export function totalPages(total: number, pageSize: number): number {
  if (total <= 0) return 1;
  return Math.max(1, Math.ceil(total / pageSize));
}

export function pageToSkip(page: number, pageSize: number): number {
  return Math.max(0, (page - 1) * pageSize);
}

export function skipToPage(skip: number, pageSize: number): number {
  return Math.floor(skip / pageSize) + 1;
}

export function clampPage(page: number, total: number, pageSize: number): number {
  const max = totalPages(total, pageSize);
  if (!Number.isFinite(page) || page < 1) return 1;
  return Math.min(page, max);
}
