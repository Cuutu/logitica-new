import type {
  EnvioOrigen,
  EstadoEnvio,
  ReceptorTipo,
} from "@/generated/prisma/client";

/** Lógica pura del detalle de envío en el portal de la tienda. */

export const RECEPTOR_TIPO_LABELS: Record<ReceptorTipo, string> = {
  TITULAR: "Titular",
  FAMILIAR: "Familiar",
  PORTERO: "Portero / encargado",
  VECINO: "Vecino/a",
  OTRO: "Otra persona",
};

/** "***1234" a partir de los últimos 4 del documento. */
export function documentoEnmascarado(last4: string | null | undefined): string | null {
  const digits = last4?.replace(/\D/g, "").slice(-4);
  return digits ? `***${digits}` : null;
}

/** "Titular", "Familiar · Ana Pérez", o solo el nombre si no se cargó el tipo. */
export function describirReceptor(input: {
  receptorTipo: ReceptorTipo | null;
  receptorNombre: string | null;
}): string | null {
  const tipo = input.receptorTipo ? RECEPTOR_TIPO_LABELS[input.receptorTipo] : null;
  const nombre = input.receptorNombre?.trim() || null;
  if (tipo && nombre) return `${tipo} · ${nombre}`;
  return tipo ?? nombre;
}

/** Solo URLs http(s) (fotos/firma subidas a Blob); cualquier otra cosa se descarta. */
export function urlSegura(value: string | null | undefined): string | null {
  const v = value?.trim();
  return v && /^https?:\/\//i.test(v) ? v : null;
}

type EventoDetalle = {
  estado: EstadoEnvio;
  createdAt: Date;
  foto: string | null;
  firma: string | null;
  dniLast4: string | null;
  receptorTipo: ReceptorTipo | null;
  receptorNombre: string | null;
  nota: string | null;
};

function ultimoEvento<T extends EventoDetalle>(eventos: T[], estado: EstadoEnvio) {
  let found: T | null = null;
  for (const ev of eventos) {
    if (ev.estado !== estado) continue;
    if (!found || ev.createdAt.getTime() > found.createdAt.getTime()) found = ev;
  }
  return found;
}

export type PruebaEntrega = {
  entregadoAt: Date;
  foto: string | null;
  firma: string | null;
  receptor: string | null;
  documento: string | null;
};

/** Prueba de entrega (último evento ENTREGADO) si el envío está entregado. */
export function buildPruebaEntrega(
  estado: EstadoEnvio,
  eventos: EventoDetalle[],
): PruebaEntrega | null {
  if (estado !== "ENTREGADO") return null;
  const ev = ultimoEvento(eventos, "ENTREGADO");
  if (!ev) return null;
  return {
    entregadoAt: ev.createdAt,
    foto: urlSegura(ev.foto),
    firma: urlSegura(ev.firma),
    receptor: describirReceptor(ev),
    documento: documentoEnmascarado(ev.dniLast4),
  };
}

export type IntentoFallido = {
  fallidoAt: Date;
  motivo: string | null;
  foto: string | null;
};

/** Último intento fallido (motivo tal como lo cargó el chofer) si el envío está FALLIDO. */
export function buildIntentoFallido(
  estado: EstadoEnvio,
  eventos: EventoDetalle[],
): IntentoFallido | null {
  if (estado !== "FALLIDO") return null;
  const ev = ultimoEvento(eventos, "FALLIDO");
  if (!ev) return null;
  return {
    fallidoAt: ev.createdAt,
    motivo: ev.nota?.trim() || null,
    foto: urlSegura(ev.foto),
  };
}

export type EdicionClientePermitida = { ok: true } | { ok: false; motivo: string };

/**
 * La tienda puede editar o cancelar solo mientras el envío está PENDIENTE y
 * todavía no está en ninguna ruta. Después lo maneja la logística.
 */
export function puedeEditarEnvioCliente(envio: {
  estado: EstadoEnvio;
  rutaId: string | null;
}): EdicionClientePermitida {
  if (envio.estado === "PENDIENTE" && !envio.rutaId) return { ok: true };
  switch (envio.estado) {
    case "ENTREGADO":
      return { ok: false, motivo: "El envío ya fue entregado." };
    case "CANCELADO":
      return { ok: false, motivo: "El envío está cancelado." };
    case "FALLIDO":
      return {
        ok: false,
        motivo: "El envío tuvo un intento fallido. Coordiná los cambios con la logística.",
      };
    case "REPROGRAMADO":
      return {
        ok: false,
        motivo: "La logística está reprogramando este envío. Coordiná los cambios con ellos.",
      };
    default:
      return {
        ok: false,
        motivo:
          "El envío ya está en una ruta de reparto. Para cambiarlo o cancelarlo, hablá con la logística.",
      };
  }
}

const PLATAFORMA_ORIGEN: Partial<Record<EnvioOrigen, string>> = {
  TIENDANUBE: "Tiendanube",
  MERCADOLIBRE: "Mercado Libre",
};

/**
 * Como editar, pero los pedidos de Tiendanube o Mercado Libre se cancelan en
 * la plataforma: la cancelación llega sola y así no quedan desincronizados.
 */
export function puedeCancelarEnvioCliente(envio: {
  estado: EstadoEnvio;
  rutaId: string | null;
  origen: EnvioOrigen;
}): EdicionClientePermitida {
  const edicion = puedeEditarEnvioCliente(envio);
  if (!edicion.ok) return edicion;
  const plataforma = PLATAFORMA_ORIGEN[envio.origen];
  if (plataforma) {
    return {
      ok: false,
      motivo: `Este pedido viene de ${plataforma}: cancelalo desde ahí.`,
    };
  }
  return { ok: true };
}
