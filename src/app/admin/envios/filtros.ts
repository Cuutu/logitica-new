/**
 * Filtros del listado de Envíos (admin): parseo desde la URL, armado del
 * `where` de Prisma y links canónicos. Módulo puro (sin prisma/auth) para
 * poder usarlo en server, client y tests.
 */
import type { EstadoEnvio, Prisma } from "@/generated/prisma/client";
import { envioWhereLogistica } from "@/lib/tenant-where";
import {
  addDaysToDateKey,
  dateKeyAr,
  parseDateKeyAsArEndExclusive,
  parseDateKeyAsArStart,
} from "@/lib/timezone-ar";
import { parsePage } from "@/lib/pagination";

export const ENVIOS_PAGE_SIZE = 50;
export const ENVIOS_BASE_PATH = "/admin/envios";

const ESTADOS: readonly EstadoEnvio[] = [
  "PENDIENTE",
  "ASIGNADO",
  "EN_CAMINO",
  "ENTREGADO",
  "FALLIDO",
  "REPROGRAMADO",
  "CANCELADO",
];

/**
 * Pseudo-estado: lo que toma la asignación (No asignado + Reprogramado, sin ruta).
 */
export const ESTADO_POR_ASIGNAR = "POR_ASIGNAR" as const;
export type EstadoFiltro = EstadoEnvio | typeof ESTADO_POR_ASIGNAR;

export type FechaPreset = "hoy" | "7d";
/** carga = createdAt · actividad = updatedAt (último cambio, ej. entregado hoy). */
export type FechaPor = "carga" | "actividad";

export type EnviosListFilters = {
  q: string;
  estado: EstadoFiltro | null;
  clienteId: string | null;
  choferId: string | null;
  zonaId: string | null;
  sinUbicacion: boolean;
  fecha: FechaPreset | null;
  /** YYYY-MM-DD (día calendario AR) */
  desde: string | null;
  /** YYYY-MM-DD (día calendario AR), inclusive */
  hasta: string | null;
  fechaPor: FechaPor;
  page: number;
};

export type RawSearchParams = Record<string, string | string[] | undefined>;

const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_Q = 100;

function first(v: string | string[] | undefined): string {
  if (Array.isArray(v)) return (v[0] ?? "").trim();
  return (v ?? "").trim();
}

function parseId(v: string | string[] | undefined): string | null {
  const s = first(v);
  return ID_RE.test(s) ? s : null;
}

export function isValidDateKey(s: string): boolean {
  if (!DATE_KEY_RE.test(s)) return false;
  const [y, m, d] = s.split("-").map(Number);
  const dt = new Date(Date.UTC(y!, m! - 1, d!));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m! - 1 &&
    dt.getUTCDate() === d
  );
}

function parseDateKey(v: string | string[] | undefined): string | null {
  const s = first(v);
  return isValidDateKey(s) ? s : null;
}

export function emptyEnviosFilters(): EnviosListFilters {
  return {
    q: "",
    estado: null,
    clienteId: null,
    choferId: null,
    zonaId: null,
    sinUbicacion: false,
    fecha: null,
    desde: null,
    hasta: null,
    fechaPor: "carga",
    page: 1,
  };
}

export function parseEnviosFilters(params: RawSearchParams): EnviosListFilters {
  const f = emptyEnviosFilters();

  f.q = first(params.q).slice(0, MAX_Q);

  const estado = first(params.estado);
  f.estado =
    estado === ESTADO_POR_ASIGNAR
      ? ESTADO_POR_ASIGNAR
      : (ESTADOS as readonly string[]).includes(estado)
        ? (estado as EstadoEnvio)
        : null;

  f.clienteId = parseId(params.clienteId);
  f.choferId = parseId(params.choferId);
  f.zonaId = parseId(params.zonaId);
  f.sinUbicacion = first(params.ubicacion) === "sin";

  const fecha = first(params.fecha);
  if (fecha === "hoy" || fecha === "7d") {
    f.fecha = fecha;
  } else if (isValidDateKey(fecha)) {
    // Legacy: ?fecha=YYYY-MM-DD = un día puntual
    f.desde = fecha;
    f.hasta = fecha;
  } else {
    f.desde = parseDateKey(params.desde);
    f.hasta = parseDateKey(params.hasta);
    if (f.desde && f.hasta && f.desde > f.hasta) {
      [f.desde, f.hasta] = [f.hasta, f.desde];
    }
  }

  f.fechaPor = first(params.fechaPor) === "actividad" ? "actividad" : "carga";
  f.page = parsePage(first(params.page));
  return f;
}

export function hasFechaFilter(f: EnviosListFilters): boolean {
  return f.fecha != null || f.desde != null || f.hasta != null;
}

/** Rango `[gte, lt)` en horario AR, o null si no hay filtro de fecha. */
export function resolveFechaRange(
  f: Pick<EnviosListFilters, "fecha" | "desde" | "hasta">,
  now = new Date(),
): { gte?: Date; lt?: Date } | null {
  const today = dateKeyAr(now);
  if (f.fecha === "hoy") {
    return {
      gte: parseDateKeyAsArStart(today),
      lt: parseDateKeyAsArEndExclusive(today),
    };
  }
  if (f.fecha === "7d") {
    return {
      gte: parseDateKeyAsArStart(addDaysToDateKey(today, -6)),
      lt: parseDateKeyAsArEndExclusive(today),
    };
  }
  if (!f.desde && !f.hasta) return null;
  const range: { gte?: Date; lt?: Date } = {};
  if (f.desde) range.gte = parseDateKeyAsArStart(f.desde);
  if (f.hasta) range.lt = parseDateKeyAsArEndExclusive(f.hasta);
  return range;
}

/** Búsqueda libre: incluye nº de pedido externo (como la búsqueda global). */
export function envioSearchOr(rawQ: string): Prisma.EnvioWhereInput[] {
  const q = rawQ.trim();
  if (!q) return [];
  const or: Prisma.EnvioWhereInput[] = [
    { destinatario: { contains: q, mode: "insensitive" } },
    { direccion: { contains: q, mode: "insensitive" } },
    { codigo: { contains: q, mode: "insensitive" } },
    { telefono: { contains: q, mode: "insensitive" } },
    { email: { contains: q, mode: "insensitive" } },
    { externalId: { contains: q.replace(/^#/, ""), mode: "insensitive" } },
    {
      externalOrderNumber: {
        contains: q.replace(/^#/, ""),
        mode: "insensitive",
      },
    },
  ];
  const digits = q.replace(/\D/g, "");
  if (digits.length >= 3 && digits !== q) {
    or.push({ telefono: { contains: digits } });
  }
  return or;
}

/**
 * `where` del listado. El scope de la logística SIEMPRE va primero en el AND:
 * ningún filtro (OR de búsqueda / sin ubicación) puede ampliarlo.
 */
export function buildEnviosWhere(
  f: EnviosListFilters,
  logisticaId: string,
  now = new Date(),
): Prisma.EnvioWhereInput {
  const and: Prisma.EnvioWhereInput[] = [envioWhereLogistica(logisticaId)];

  if (f.estado === ESTADO_POR_ASIGNAR) {
    and.push({ estado: { in: ["PENDIENTE", "REPROGRAMADO"] }, rutaId: null });
  } else if (f.estado) {
    and.push({ estado: f.estado });
  }
  if (f.clienteId) and.push({ clienteId: f.clienteId });
  if (f.choferId) and.push({ ruta: { is: { choferId: f.choferId } } });
  if (f.zonaId) and.push({ zonaId: f.zonaId });
  if (f.sinUbicacion) and.push({ OR: [{ lat: null }, { lng: null }] });

  const range = resolveFechaRange(f, now);
  if (range) {
    and.push(
      f.fechaPor === "actividad" ? { updatedAt: range } : { createdAt: range },
    );
  }

  const or = envioSearchOr(f.q);
  if (or.length) and.push({ OR: or });

  return { AND: and };
}

/** Query string canónico (solo claves conocidas). */
export function enviosFiltersToSearchParams(
  f: Partial<EnviosListFilters>,
): URLSearchParams {
  const p = new URLSearchParams();
  if (f.q?.trim()) p.set("q", f.q.trim());
  if (f.estado) p.set("estado", f.estado);
  if (f.clienteId) p.set("clienteId", f.clienteId);
  if (f.choferId) p.set("choferId", f.choferId);
  if (f.zonaId) p.set("zonaId", f.zonaId);
  if (f.sinUbicacion) p.set("ubicacion", "sin");
  if (f.fecha) {
    p.set("fecha", f.fecha);
  } else {
    if (f.desde) p.set("desde", f.desde);
    if (f.hasta) p.set("hasta", f.hasta);
  }
  const conFecha = !!(f.fecha || f.desde || f.hasta);
  if (conFecha && f.fechaPor === "actividad") p.set("fechaPor", "actividad");
  if (f.page && f.page > 1) p.set("page", String(f.page));
  return p;
}

export function enviosListHref(f: Partial<EnviosListFilters> = {}): string {
  const qs = enviosFiltersToSearchParams(f).toString();
  return qs ? `${ENVIOS_BASE_PATH}?${qs}` : ENVIOS_BASE_PATH;
}

export function hasActiveEnviosFilters(f: EnviosListFilters): boolean {
  return !!(
    f.q ||
    f.estado ||
    f.clienteId ||
    f.choferId ||
    f.zonaId ||
    f.sinUbicacion ||
    hasFechaFilter(f)
  );
}

/**
 * `?volver=` del detalle → solo claves de filtro conocidas (whitelist),
 * siempre relativo a /admin/envios.
 */
export function sanitizeVolverQuery(raw: string | string[] | undefined): string {
  const s = first(raw);
  if (!s) return "";
  let params: URLSearchParams;
  try {
    params = new URLSearchParams(s.replace(/^\?/, ""));
  } catch {
    return "";
  }
  const obj: RawSearchParams = {};
  for (const [k, v] of params) obj[k] = v;
  return enviosFiltersToSearchParams(parseEnviosFilters(obj)).toString();
}

export function envioDetailHref(envioId: string, volverQuery?: string): string {
  const base = `${ENVIOS_BASE_PATH}/${envioId}`;
  return volverQuery ? `${base}?volver=${encodeURIComponent(volverQuery)}` : base;
}

/** Links de KPIs: misma regla que el número que muestran. */
export function kpiEstadoHref(estado: EstadoEnvio): string {
  if (estado === "ENTREGADO") {
    // El KPI cuenta entregados HOY (por último cambio) → mismo filtro.
    return enviosListHref({
      estado,
      fecha: "hoy",
      fechaPor: "actividad",
    });
  }
  return enviosListHref({ estado });
}

/** Listado de envíos sin coordenadas, opcionalmente acotado (ej. por asignar). */
export function sinUbicacionHref(
  extra: Partial<EnviosListFilters> = {},
): string {
  return enviosListHref({ ...extra, sinUbicacion: true });
}
