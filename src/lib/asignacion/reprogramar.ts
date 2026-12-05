/**
 * Reprogramación de fallidos / reprogramados: lógica pura (fechas AR,
 * chofer anterior, agrupado por chofer). Sin prisma → testeable y usable en client.
 */
import type { EstadoEnvio } from "@/generated/prisma/client";
import { AR_OFFSET, AR_TZ, addDaysToDateKey, dateKeyAr } from "@/lib/timezone-ar";

export type DiaReprogramacion = "hoy" | "manana";

export const ESTADOS_REPROGRAMABLES: readonly EstadoEnvio[] = [
  "FALLIDO",
  "REPROGRAMADO",
];

/** Valor especial de chofer: "cada envío vuelve con su chofer anterior". */
export const CHOFER_ANTERIOR = "ANTERIOR" as const;

export function isEstadoReprogramable(estado: EstadoEnvio): boolean {
  return ESTADOS_REPROGRAMABLES.includes(estado);
}

export function isDiaReprogramacion(v: unknown): v is DiaReprogramacion {
  return v === "hoy" || v === "manana";
}

/** Día calendario AR (YYYY-MM-DD). "mañana" = día siguiente en AR, no en UTC. */
export function fechaKeyParaDia(
  dia: DiaReprogramacion,
  now = new Date(),
): string {
  const hoy = dateKeyAr(now);
  return dia === "manana" ? addDaysToDateKey(hoy, 1) : hoy;
}

/** Mediodía AR de un día calendario: `fecha` de ruta sin drift de TZ. */
export function noonDateKeyAr(dateKey: string): Date {
  return new Date(`${dateKey}T12:00:00${AR_OFFSET}`);
}

/** "jue 4/12" */
export function etiquetaDiaCorta(dateKey: string): string {
  const d = noonDateKeyAr(dateKey);
  const weekday = new Intl.DateTimeFormat("es-AR", {
    timeZone: AR_TZ,
    weekday: "short",
  })
    .format(d)
    .replace(".", "");
  const [, m, day] = dateKey.split("-").map(Number);
  return `${weekday} ${day}/${m}`;
}

type RutaChofer = {
  choferId: string;
  chofer?: { user: { nombre: string } } | null;
};

export type ChoferAnterior = { id: string; nombre: string | null };

/**
 * Chofer de la ruta anterior del envío.
 * FALLIDO conserva `ruta`; REPROGRAMADO la pierde, entonces se usa la
 * última parada histórica (RutaParada, ordenada desc por el caller).
 */
export function choferAnteriorDeEnvio(envio: {
  ruta?: RutaChofer | null;
  rutaParadas?: Array<{ ruta: RutaChofer | null }> | null;
}): ChoferAnterior | null {
  if (envio.ruta?.choferId) {
    return {
      id: envio.ruta.choferId,
      nombre: envio.ruta.chofer?.user.nombre ?? null,
    };
  }
  const prev = envio.rutaParadas?.find((p) => p.ruta?.choferId)?.ruta;
  if (prev?.choferId) {
    return { id: prev.choferId, nombre: prev.chofer?.user.nombre ?? null };
  }
  return null;
}

export type EleccionChofer = {
  /** id de chofer, o CHOFER_ANTERIOR */
  choferId: string;
  /** Con CHOFER_ANTERIOR: a quién van los que no tienen anterior activo. */
  fallbackChoferId?: string | null;
};

export type AgrupadoReprogramacion =
  | { ok: true; grupos: Map<string, string[]> }
  | { ok: false; error: string; sinChofer: string[] };

/** Agrupa envíos por chofer destino validando que sea un chofer activo. */
export function agruparReprogramacion(
  envios: Array<{ id: string; choferAnteriorId: string | null }>,
  eleccion: EleccionChofer,
  choferesActivos: ReadonlySet<string>,
): AgrupadoReprogramacion {
  const grupos = new Map<string, string[]>();
  const push = (choferId: string, envioId: string) => {
    const list = grupos.get(choferId) ?? [];
    list.push(envioId);
    grupos.set(choferId, list);
  };

  if (eleccion.choferId !== CHOFER_ANTERIOR) {
    if (!choferesActivos.has(eleccion.choferId)) {
      return {
        ok: false,
        error: "Chofer no encontrado o inactivo",
        sinChofer: [],
      };
    }
    for (const e of envios) push(eleccion.choferId, e.id);
    return { ok: true, grupos };
  }

  const fallback =
    eleccion.fallbackChoferId && choferesActivos.has(eleccion.fallbackChoferId)
      ? eleccion.fallbackChoferId
      : null;
  if (eleccion.fallbackChoferId && !fallback) {
    return {
      ok: false,
      error: "Chofer no encontrado o inactivo",
      sinChofer: [],
    };
  }

  const sinChofer: string[] = [];
  for (const e of envios) {
    const anterior =
      e.choferAnteriorId && choferesActivos.has(e.choferAnteriorId)
        ? e.choferAnteriorId
        : null;
    const destino = anterior ?? fallback;
    if (destino) push(destino, e.id);
    else sinChofer.push(e.id);
  }

  if (sinChofer.length > 0) {
    return {
      ok: false,
      error:
        sinChofer.length === 1
          ? "1 envío no tiene chofer anterior activo: elegí a quién asignarlo"
          : `${sinChofer.length} envíos no tienen chofer anterior activo: elegí a quién asignarlos`,
      sinChofer,
    };
  }

  return { ok: true, grupos };
}

/** Chofer sugerido por defecto para un conjunto de envíos. */
export function choferSugerido(
  envios: Array<{ choferAnteriorId: string | null }>,
  choferesActivos: ReadonlySet<string>,
): string {
  const anteriores = envios.map((e) =>
    e.choferAnteriorId && choferesActivos.has(e.choferAnteriorId)
      ? e.choferAnteriorId
      : null,
  );
  const distintos = new Set(anteriores.filter((x): x is string => !!x));
  if (distintos.size === 0) return "";
  // Todos con el mismo chofer anterior → ese chofer, explícito.
  if (distintos.size === 1 && anteriores.every((a) => a != null)) {
    return [...distintos][0]!;
  }
  return CHOFER_ANTERIOR;
}
