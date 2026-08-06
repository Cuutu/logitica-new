import type { ChoferDiaView } from "@/lib/rutas/chofer-dia";
import type { EstadoEnvio } from "@/generated/prisma/client";
import type { CachedChoferDia } from "@/lib/chofer-offline/types";
import { getRouteCache, setRouteCache } from "@/lib/chofer-offline/db";

export const CHOFER_ESTADO_LOCAL_EVENT = "chofer-estado-local";
export const CHOFER_RUTA_INICIADA_EVENT = "chofer-ruta-iniciada";

export type LocalEstadoOverride = {
  envioId: string;
  estado: EstadoEnvio;
};

export function dispatchRutaIniciadaLocal(envioIds: string[]) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent(CHOFER_RUTA_INICIADA_EVENT, { detail: { envioIds } }),
  );
}

export function dispatchLocalEstado(override: LocalEstadoOverride) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent(CHOFER_ESTADO_LOCAL_EVENT, { detail: override }),
  );
}

function serializeParada(e: ChoferDiaView["envios"][number]) {
  return {
    ...e,
    ventanaDesde: e.ventanaDesde?.toISOString() ?? null,
    ventanaHasta: e.ventanaHasta?.toISOString() ?? null,
  };
}

export function serializeChoferDia(dia: ChoferDiaView): CachedChoferDia {
  return {
    ...dia,
    rutas: dia.rutas.map((r) => ({
      id: r.id,
      createdAt: r.createdAt.toISOString(),
    })),
    envios: dia.envios.map(serializeParada),
    paradaActiva: dia.paradaActiva
      ? serializeParada(dia.paradaActiva)
      : undefined,
    cachedAt: new Date().toISOString(),
  };
}

function hydrateParada(
  e: CachedChoferDia["envios"][number],
): ChoferDiaView["envios"][number] {
  return {
    id: e.id,
    destinatario: e.destinatario,
    direccion: e.direccion,
    telefono: e.telefono,
    estado: e.estado,
    orden: e.orden,
    notasEntrega: e.notasEntrega,
    ventanaDesde: e.ventanaDesde ? new Date(e.ventanaDesde) : null,
    ventanaHasta: e.ventanaHasta ? new Date(e.ventanaHasta) : null,
    rutaId: e.rutaId,
    ordenDisplay: e.ordenDisplay,
    tipoOrigen: e.tipoOrigen ?? "CLIENTE",
    pagador: e.pagador ?? null,
    precioServicio: e.precioServicio ?? null,
    medioPagoPrevisto: e.medioPagoPrevisto ?? null,
    estadoCobro: e.estadoCobro ?? null,
    entregadoSinCobrarMotivo: e.entregadoSinCobrarMotivo ?? null,
  };
}

export function deserializeChoferDia(cached: CachedChoferDia): ChoferDiaView {
  const { cachedAt: _c, ...rest } = cached;
  const envios = cached.envios.map(hydrateParada);
  return {
    ...rest,
    envios,
    rutas: cached.rutas.map((r) => ({
      id: r.id,
      createdAt: new Date(r.createdAt),
    })),
    paradaActiva: cached.paradaActiva
      ? envios.find((e) => e.id === cached.paradaActiva!.id) ??
        hydrateParada(cached.paradaActiva)
      : undefined,
  };
}

export async function cacheChoferDia(dia: ChoferDiaView) {
  await setRouteCache(serializeChoferDia(dia));
}

export async function loadCachedChoferDia(): Promise<ChoferDiaView | null> {
  const raw = await getRouteCache();
  if (!raw) return null;
  return deserializeChoferDia(raw);
}

export function applyLocalOverrides(
  dia: ChoferDiaView,
  overrides: Map<string, EstadoEnvio>,
): ChoferDiaView {
  if (overrides.size === 0) return dia;

  const envios = dia.envios.map((e) => {
    const local = overrides.get(e.id);
    return local ? { ...e, estado: local } : e;
  });

  const TERMINADO: EstadoEnvio[] = ["ENTREGADO", "FALLIDO"];
  const completadas = envios.filter((e) => TERMINADO.includes(e.estado)).length;
  const rutaIniciada = envios.some(
    (e) => e.estado === "EN_CAMINO" || TERMINADO.includes(e.estado),
  );
  const puedeIniciar = envios.some((e) => e.estado === "ASIGNADO");
  const paradaActiva = envios.find((e) => !TERMINADO.includes(e.estado));
  const progress = envios.length
    ? Math.round((completadas / envios.length) * 100)
    : 0;

  return {
    ...dia,
    envios,
    rutaIniciada,
    puedeIniciar,
    completadas,
    paradaActiva,
    progress,
  };
}
