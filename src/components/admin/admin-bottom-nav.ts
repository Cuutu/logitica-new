/**
 * Barra inferior móvil del admin (lógica pura): qué secciones van fijas en
 * la barra y cuáles en "Más". Sale del menú principal (admin-nav), así que
 * los ítems `hidden: true` nunca aparecen.
 */

export type AdminNavItemLite = {
  href: string;
  label: string;
  exact?: boolean;
  hidden?: boolean;
};

/** Orden fijo de la barra: Inicio · Envíos · Asignación · Rutas (+ Más). */
export const BARRA_INFERIOR_HREFS = [
  "/admin/inicio",
  "/admin/envios",
  "/admin/asignacion",
  "/admin/rutas",
] as const;

export function isAdminNavActive(
  pathname: string,
  item: { href: string; exact?: boolean },
): boolean {
  if (item.exact) return pathname === item.href;
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

export function dividirBarraInferior<T extends AdminNavItemLite>(
  items: readonly T[],
): { principales: T[]; mas: T[] } {
  const visibles = items.filter((i) => !i.hidden);
  const principales = BARRA_INFERIOR_HREFS.flatMap((href) => {
    const item = visibles.find((i) => i.href === href);
    return item ? [item] : [];
  });
  const enBarra = new Set(principales.map((i) => i.href));
  const mas = visibles.filter((i) => !enBarra.has(i.href));
  return { principales, mas };
}

/** Ítem activo de la barra: el href de una sección fija, "mas" o null. */
export function itemActivoBarra(
  pathname: string,
  principales: readonly AdminNavItemLite[],
  mas: readonly AdminNavItemLite[],
): string | null {
  const fijo = principales.find((i) => isAdminNavActive(pathname, i));
  if (fijo) return fijo.href;
  if (mas.some((i) => isAdminNavActive(pathname, i))) return MAS_KEY;
  return null;
}

export const MAS_KEY = "mas";
