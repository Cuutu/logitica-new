export const DEFAULT_PAGE_SIZE = 25;

export function parsePage(value?: string | null) {
  const n = Number(value);
  return n >= 1 && Number.isFinite(n) ? Math.floor(n) : 1;
}

export function paginationMeta(total: number, page: number, pageSize = DEFAULT_PAGE_SIZE) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, totalPages);
  return {
    page: safePage,
    pageSize,
    total,
    totalPages,
    skip: (safePage - 1) * pageSize,
    hasPrev: safePage > 1,
    hasNext: safePage < totalPages,
  };
}
