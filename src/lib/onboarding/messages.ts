import type { EstadoPipeline } from "@/lib/onboarding/states";
import { ESTADO_ONBOARDING_LABELS } from "@/lib/onboarding/states";
import {
  enlaceAbsolutoParaRegla,
  guiaParaRegla,
  guiaUrl,
  kitBaseUrl,
  plantillaCsvUrl,
} from "@/lib/onboarding/kit";

export type MessageContext = {
  nombreAdmin: string;
  nombreLogistica: string;
  pasoPendiente: string | null;
  cantidadPaquetes: number;
  nombreResponsableTukit: string | null;
  enlaceRelativo: string;
};

function firstName(nombre: string): string {
  const part = nombre.trim().split(/\s+/)[0];
  return part || nombre.trim() || "hola";
}

export function labelPaso(paso: EstadoPipeline | string | null): string {
  if (!paso) return "el próximo paso";
  return ESTADO_ONBOARDING_LABELS[paso] ?? paso;
}

export function buildMensaje(regla: string, ctx: MessageContext): string {
  const nombre = firstName(ctx.nombreAdmin);
  const tukit = ctx.nombreResponsableTukit
    ? firstName(ctx.nombreResponsableTukit)
    : "el equipo de TUKIT";
  const paso = ctx.pasoPendiente
    ? labelPaso(ctx.pasoPendiente)
    : "seguir operando";
  const guia = ctx.enlaceRelativo || enlaceAbsolutoParaRegla(regla);
  const plantilla = plantillaCsvUrl();
  const kit = kitBaseUrl();

  switch (regla) {
    case "SIN_LOGIN":
      return `Hola, ${nombre}. Ya dejamos lista la cuenta de ${ctx.nombreLogistica} en TUKIT. Cuando puedas, entrá con tu usuario y arrancamos juntos la configuración. Guía rápida (2 min): ${guia}. Si necesitás una mano, escribime y lo vemos.`;
    case "SIN_PRIMER_PAQUETE":
      return `Hola, ${nombre}. Vi que ya entraste a TUKIT con ${ctx.nombreLogistica}. El siguiente paso es cargar el primer envío (manual o CSV). Te dejo la guía: ${guia}. Si preferís, lo hacemos juntos.`;
    case "CSV_ERROR":
      return `Hola, ${nombre}. Vi que hubo un problema al importar el CSV de ${ctx.nombreLogistica}. Usá esta plantilla oficial: ${plantilla} y mirá la guía: ${guia}. Decime y lo resolvemos rápido.`;
    case "SIN_CHOFER_O_RUTA":
      return `Hola, ${nombre}. Vi que ya cargaste ${ctx.cantidadPaquetes} envío${ctx.cantidadPaquetes === 1 ? "" : "s"} en ${ctx.nombreLogistica}, pero todavía no asignaste chofer o no despachaste una ruta. Guía rápida: ${guia}. Si querés, respondeme y lo configuramos juntos.`;
    case "PRIMERA_ENTREGA":
      return `Hola, ${nombre}. ¡Felicitaciones! ${ctx.nombreLogistica} ya completó su primera entrega con TUKIT. Para consolidar, lo ideal es cargar el siguiente lote esta semana. Guía: ${guia}. Cualquier duda, ${tukit} está para ayudarte.`;
    case "SIN_REOPERAR":
      return `Hola, ${nombre}. La primera entrega de ${ctx.nombreLogistica} salió bien, pero todavía no vemos una nueva operación. Acá tenés cómo retomar en 3 minutos: ${guia}. Si necesitás una mano, avisame.`;
    case "ACTIVO_INACTIVO":
      return `Hola, ${nombre}. Hace un tiempo que ${ctx.nombreLogistica} no opera con TUKIT. ¿Pasó algo o necesitás apoyo para retomar? Guía corta: ${guia}. Más recursos: ${kit}. Estoy para ayudarte.`;
    default:
      return `Hola, ${nombre}. Desde TUKIT te escribimos por ${ctx.nombreLogistica}: el próximo paso es ${paso}. Guía: ${guiaUrl(guiaParaRegla(regla))}. Si querés, lo vemos juntos.`;
  }
}

/** Path relativo (panel) + guía pública absoluta se arman en propose. */
export function enlaceParaRegla(regla: string): string {
  return enlaceAbsolutoParaRegla(regla);
}

export function enlacePanelParaRegla(regla: string): string {
  switch (regla) {
    case "SIN_LOGIN":
      return "/login";
    case "SIN_PRIMER_PAQUETE":
    case "CSV_ERROR":
      return "/admin/envios";
    case "SIN_CHOFER_O_RUTA":
      return "/admin/asignacion";
    case "PRIMERA_ENTREGA":
    case "SIN_REOPERAR":
    case "ACTIVO_INACTIVO":
      return "/admin/inicio";
    default:
      return "/admin/inicio";
  }
}
