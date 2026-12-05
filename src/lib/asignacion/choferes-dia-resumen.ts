/**
 * Resumen por chofer de sus rutas abiertas de un día (lógica pura).
 * Mismo criterio que `getChoferesDia` (src/lib/admin-choferes-dia.ts), pero
 * para cualquier fecha: lo usa la vista Hoy/Mañana de Rutas.
 */
import type { EstadoEnvio, EstadoRuta } from "@/generated/prisma/client";
import type {
  ChoferDiaParada,
  ChoferDiaResumen,
  ChoferRutaHoy,
} from "@/lib/admin-choferes-dia";

export type RutaDiaInput = {
  id: string;
  choferId: string;
  estado: EstadoRuta;
  startedAt: Date | null;
  chofer: { nombre: string; telefono: string };
  envios: {
    id: string;
    destinatario: string;
    direccion: string;
    telefono: string | null;
    estado: EstadoEnvio;
    orden: number | null;
  }[];
};

export type ChoferActivoInput = { id: string; nombre: string; telefono: string };

const ESTADOS_PENDIENTES: EstadoEnvio[] = ["PENDIENTE", "ASIGNADO", "REPROGRAMADO"];

/** Ya salió a repartir: startedAt o alguna parada en marcha/cerrada. */
function rutaIniciada(ruta: RutaDiaInput): boolean {
  if (ruta.startedAt) return true;
  return ruta.envios.some(
    (e) =>
      e.estado === "EN_CAMINO" ||
      e.estado === "ENTREGADO" ||
      e.estado === "FALLIDO",
  );
}

function recalcular(c: ChoferDiaResumen) {
  const p = c.paradas;
  c.total = p.length;
  c.entregados = p.filter((x) => x.estado === "ENTREGADO").length;
  c.fallidos = p.filter((x) => x.estado === "FALLIDO").length;
  c.enCamino = p.filter((x) => x.estado === "EN_CAMINO").length;
  c.pendientes = p.filter((x) => ESTADOS_PENDIENTES.includes(x.estado)).length;
  c.progress = c.total ? Math.round((c.entregados / c.total) * 100) : 0;
}

/** Agrupa rutas por chofer; descarta choferes sin paradas. */
export function resumirChoferesDia(rutas: RutaDiaInput[]): ChoferDiaResumen[] {
  const byChofer = new Map<string, ChoferDiaResumen>();

  for (const ruta of rutas) {
    const paradas: ChoferDiaParada[] = ruta.envios.map((e) => ({
      id: e.id,
      destinatario: e.destinatario,
      direccion: e.direccion,
      telefono: e.telefono,
      estado: e.estado,
      orden: e.orden,
      rutaId: ruta.id,
    }));

    let c = byChofer.get(ruta.choferId);
    if (!c) {
      c = {
        choferId: ruta.choferId,
        nombre: ruta.chofer.nombre,
        telefono: ruta.chofer.telefono,
        total: 0,
        entregados: 0,
        fallidos: 0,
        enCamino: 0,
        pendientes: 0,
        progress: 0,
        enCurso: false,
        rutas: [],
        paradas: [],
      };
      byChofer.set(ruta.choferId, c);
    }
    c.rutas.push({ id: ruta.id, estado: ruta.estado });
    c.paradas.push(...paradas);
    c.enCurso = c.enCurso || rutaIniciada(ruta);
    recalcular(c);
  }

  return [...byChofer.values()]
    .filter((c) => c.total > 0)
    .sort((a, b) => {
      if (a.enCurso !== b.enCurso) return a.enCurso ? -1 : 1;
      return a.nombre.localeCompare(b.nombre, "es");
    });
}

/** Todos los choferes activos, con su resumen del día o vacío ("sin ruta"). */
export function choferesConRutaDia(
  activos: ChoferActivoInput[],
  conRuta: ChoferDiaResumen[],
): ChoferRutaHoy[] {
  const byId = new Map(conRuta.map((c) => [c.choferId, c]));

  return activos
    .map((a): ChoferRutaHoy => {
      const r = byId.get(a.id);
      if (r) {
        const primary =
          r.rutas.find((x) => x.estado === "EN_CURSO") ?? r.rutas[0];
        return { ...r, primaryRutaId: primary?.id ?? null, sinRuta: r.total === 0 };
      }
      return {
        choferId: a.id,
        nombre: a.nombre,
        telefono: a.telefono,
        total: 0,
        entregados: 0,
        fallidos: 0,
        enCamino: 0,
        pendientes: 0,
        progress: 0,
        enCurso: false,
        rutas: [],
        paradas: [],
        primaryRutaId: null,
        sinRuta: true,
      };
    })
    .sort((a, b) => {
      if (a.sinRuta !== b.sinRuta) return a.sinRuta ? 1 : -1;
      if (a.enCurso !== b.enCurso) return a.enCurso ? -1 : 1;
      return a.nombre.localeCompare(b.nombre, "es");
    });
}
