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

/**
 * Paginación con un grupo "fijado arriba" (ej. No asignados primero).
 * El listado completo es: [pinned..., rest...]. Dado el corte global
 * `skip/take`, devuelve cuánto leer de cada grupo.
 */
export function pinnedPageWindow(pinnedTotal: number, skip: number, take: number) {
  const pinned = Math.max(0, pinnedTotal);
  const start = Math.max(0, skip);
  const size = Math.max(0, take);

  const pinnedSkip = Math.min(start, pinned);
  const pinnedTake = Math.max(0, Math.min(size, pinned - start));
  const restSkip = Math.max(0, start - pinned);
  const restTake = size - pinnedTake;

  return { pinnedSkip, pinnedTake, restSkip, restTake };
}
