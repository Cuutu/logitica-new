import type { ChoferDiaView } from "@/lib/rutas/chofer-dia";
import type { EstadoEnvio } from "@/generated/prisma/client";
import type { CachedChoferDia } from "@/lib/chofer-offline/types";
import { getRouteCache, setRouteCache } from "@/lib/chofer-offline/db";
import { dateKeyAr } from "@/lib/timezone-ar";
import {
  elegirParadaActiva,
  isParadaCerrada,
  ordenarParadas,
} from "@/lib/envio/paradas-chofer";

export const CHOFER_ESTADO_LOCAL_EVENT = "chofer-estado-local";
export const CHOFER_ESTADO_LOCAL_CLEAR_EVENT = "chofer-estado-local-clear";
export const CHOFER_RUTA_INICIADA_EVENT = "chofer-ruta-iniciada";
export const CHOFER_POSTERGADA_LOCAL_EVENT = "chofer-postergada-local";

export type LocalEstadoOverride = {
  envioId: string;
  estado: EstadoEnvio;
};

export type LocalPostergada = {
  envioId: string;
  /** ISO */
  postergadoAt: string;
};

export function dispatchRutaIniciadaLocal(envioIds: string[]) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent(CHOFER_RUTA_INICIADA_EVENT, { detail: { envioIds } }),
  );
}

/** Estado local (entrega/fallo registrado o guardado en el celular). */
export function dispatchLocalEstado(override: LocalEstadoOverride) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent(CHOFER_ESTADO_LOCAL_EVENT, { detail: override }),
  );
}

/** Quita el estado local (entrega descartada o rechazada por el servidor). */
export function dispatchClearLocalEstado(envioIds: string[]) {
  if (typeof window === "undefined" || envioIds.length === 0) return;
  window.dispatchEvent(
    new CustomEvent(CHOFER_ESTADO_LOCAL_CLEAR_EVENT, { detail: { envioIds } }),
  );
}

/** "Reintentar más tarde" aplicado: la parada pasa al final sin esperar al servidor. */
export function dispatchPostergadaLocal(detail: LocalPostergada) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent(CHOFER_POSTERGADA_LOCAL_EVENT, { detail }),
  );
}

function serializeParada(e: ChoferDiaView["envios"][number]) {
  return {
    ...e,
    ventanaDesde: e.ventanaDesde?.toISOString() ?? null,
    ventanaHasta: e.ventanaHasta?.toISOString() ?? null,
    postergadoAt: e.postergadoAt?.toISOString() ?? null,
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
    // El número fijo viene calculado del servidor: offline se muestra el mismo.
    ordenDisplay: e.ordenDisplay,
    tipoOrigen: e.tipoOrigen ?? "CLIENTE",
    pagador: e.pagador ?? null,
    precioServicio: e.precioServicio ?? null,
    medioPagoPrevisto: e.medioPagoPrevisto ?? null,
    estadoCobro: e.estadoCobro ?? null,
    entregadoSinCobrarMotivo: e.entregadoSinCobrarMotivo ?? null,
    localidad: e.localidad ?? null,
    lat: e.lat ?? null,
    lng: e.lng ?? null,
    clienteNombre: e.clienteNombre ?? null,
    numeroPedido: e.numeroPedido ?? null,
    postergadoAt: e.postergadoAt ? new Date(e.postergadoAt) : null,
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
  // La ruta guardada de otro día no sirve (y confundiría la numeración).
  if (dateKeyAr(new Date(raw.cachedAt)) !== dateKeyAr()) return null;
  return deserializeChoferDia(raw);
}

/**
 * Aplica estados / postergaciones locales (cola offline, acciones recién hechas)
 * sobre la vista del servidor. No reordena `envios` ni cambia `ordenDisplay`:
 * el número de parada es el mismo online y offline.
 */
export function applyLocalOverrides(
  dia: ChoferDiaView,
  overrides: Map<string, EstadoEnvio>,
  postergadas: Map<string, Date> = new Map(),
): ChoferDiaView {
  if (overrides.size === 0 && postergadas.size === 0) return dia;

  const envios = dia.envios.map((e) => {
    const local = overrides.get(e.id);
    const postergadoLocal = postergadas.get(e.id);
    let next = e;
    // Nunca "reabrir" una parada que el servidor ya cerró.
    if (local && !(isParadaCerrada(e.estado) && !isParadaCerrada(local))) {
      next = { ...next, estado: local };
    }
    if (postergadoLocal && !isParadaCerrada(next.estado)) {
      const actual = next.postergadoAt?.getTime() ?? 0;
      if (postergadoLocal.getTime() > actual) {
        next = { ...next, postergadoAt: postergadoLocal };
      }
    }
    return next;
  });

  const completadas = envios.filter((e) => isParadaCerrada(e.estado)).length;
  const rutaIniciada =
    dia.rutaIniciada ||
    envios.some((e) => e.estado === "EN_CAMINO" || isParadaCerrada(e.estado));
  const puedeIniciar = envios.some((e) => e.estado === "ASIGNADO");
  const paradaActiva = elegirParadaActiva(
    ordenarParadas(envios, (e) => e.ordenDisplay),
  );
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
