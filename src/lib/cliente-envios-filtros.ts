import type { EstadoEnvio, Prisma } from "@/generated/prisma/client";
import { dateKeyAr, dayRangeAr } from "@/lib/timezone-ar";

/**
 * Filtros de /cliente/envios y criterios de las tarjetas del inicio.
 * Las tarjetas cuentan con el mismo `where` que usa la lista: el número de la
 * tarjeta y los envíos que se ven al tocarla son siempre los mismos.
 */

export const CLIENTE_VISTAS = ["sin-ruta", "en-ruta", "entregados", "fallidos"] as const;
export type ClienteVista = (typeof CLIENTE_VISTAS)[number];

export const CLIENTE_VISTA_INFO: Record<
  ClienteVista,
  {
    /** Título de la tarjeta (día de hoy). */
    label: string;
    /** Qué cuenta, en una línea. */
    hint: string;
    /** Estado cuyo color usa la tarjeta. */
    color: EstadoEnvio;
    /** El criterio depende del día elegido. */
    usaFecha: boolean;
  }
> = {
  "sin-ruta": {
    label: "Sin ruta",
    hint: "Esperan que la logística los asigne",
    color: "PENDIENTE",
    usaFecha: false,
  },
  "en-ruta": {
    label: "En ruta",
    hint: "En una ruta del día, sin entregar todavía",
    color: "EN_CAMINO",
    usaFecha: true,
  },
  entregados: {
    label: "Entregados",
    hint: "Entregados en el día",
    color: "ENTREGADO",
    usaFecha: true,
  },
  fallidos: {
    label: "Fallidos",
    hint: "Intento fallido en el día, sin resolver",
    color: "FALLIDO",
    usaFecha: true,
  },
};

const ESTADOS: readonly EstadoEnvio[] = [
  "PENDIENTE",
  "ASIGNADO",
  "EN_CAMINO",
  "ENTREGADO",
  "FALLIDO",
  "REPROGRAMADO",
  "CANCELADO",
];

export type ClienteEnviosFiltros = {
  estado?: EstadoEnvio;
  vista?: ClienteVista;
  /** Día (YYYY-MM-DD, calendario AR) para las vistas que dependen de la fecha. */
  fecha: string;
  q?: string;
};

export type ClienteEnviosSearchParams = {
  estado?: string;
  vista?: string;
  fecha?: string;
  q?: string;
};

function isValidDateKey(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const dt = new Date(Date.UTC(y!, m! - 1, d!));
  return (
    dt.getUTCFullYear() === y && dt.getUTCMonth() === m! - 1 && dt.getUTCDate() === d
  );
}

/** Parámetros de URL → filtros válidos (lo desconocido se ignora). */
export function parseClienteEnviosFiltros(
  params: ClienteEnviosSearchParams,
  now: Date = new Date(),
): ClienteEnviosFiltros {
  const estado = ESTADOS.find((e) => e === params.estado);
  const vista = CLIENTE_VISTAS.find((v) => v === params.vista);
  const fecha =
    params.fecha && isValidDateKey(params.fecha) ? params.fecha : dateKeyAr(now);
  const q = params.q?.trim() || undefined;
  return { estado, vista, fecha, q };
}

/** Criterio de cada vista para un día (calendario AR). */
export function clienteVistaWhere(
  vista: ClienteVista,
  fecha: string,
): Prisma.EnvioWhereInput {
  const dia = dayRangeAr(fecha);
  switch (vista) {
    case "sin-ruta":
      // Todavía en ninguna ruta, de cualquier día de carga: es lo que falta despachar.
      return { rutaId: null, estado: { in: ["PENDIENTE", "REPROGRAMADO"] } };
    case "en-ruta":
      return {
        ruta: { is: { fecha: dia } },
        estado: { in: ["PENDIENTE", "ASIGNADO", "EN_CAMINO", "REPROGRAMADO"] },
      };
    case "entregados":
      return {
        estado: "ENTREGADO",
        eventos: { some: { estado: "ENTREGADO", createdAt: dia } },
      };
    case "fallidos":
      return {
        estado: "FALLIDO",
        eventos: { some: { estado: "FALLIDO", createdAt: dia } },
      };
  }
}

/**
 * `where` de la lista del portal. El filtro por cliente va siempre y no lo
 * puede pisar ningún parámetro (aislamiento entre tiendas).
 */
export function buildClienteEnviosWhere(
  clienteId: string,
  filtros: ClienteEnviosFiltros,
): Prisma.EnvioWhereInput {
  if (!clienteId) throw new Error("clienteId requerido");
  const and: Prisma.EnvioWhereInput[] = [];
  if (filtros.estado) and.push({ estado: filtros.estado });
  if (filtros.vista) and.push(clienteVistaWhere(filtros.vista, filtros.fecha));
  if (filtros.q) {
    const q = filtros.q;
    and.push({
      OR: [
        { destinatario: { contains: q, mode: "insensitive" } },
        { direccion: { contains: q, mode: "insensitive" } },
        { codigo: { contains: q, mode: "insensitive" } },
      ],
    });
  }
  return and.length ? { clienteId, AND: and } : { clienteId };
}

/** Link de una tarjeta del inicio a la lista con exactamente esos envíos. */
export function clienteVistaHref(
  vista: ClienteVista,
  fecha: string,
  basePath = "/cliente/envios",
) {
  const params = new URLSearchParams({ vista });
  if (CLIENTE_VISTA_INFO[vista].usaFecha) params.set("fecha", fecha);
  return `${basePath}?${params.toString()}`;
}
