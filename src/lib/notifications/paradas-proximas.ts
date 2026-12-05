import { after } from "next/server";
import { prisma } from "@/lib/prisma";
import { startOfTodayAr, todayRangeAr } from "@/lib/timezone-ar";
import {
  AVISO_PROXIMO_PARADAS,
  seleccionarAvisosProximos,
} from "@/lib/notifications/aviso-proximo";

export type AvisoProximoEnviado = {
  envioId: string;
  enviosAntes: number;
  email: "enviado" | "omitido" | "error";
  whatsapp: "enviado" | "omitido" | "error";
};

export type AvisarParadasProximasResult = {
  /** Envíos que esta llamada marcó y a los que intentó avisar. */
  avisados: AvisoProximoEnviado[];
};

function emailOutcome(
  r: PromiseSettledResult<{ skipped: true } | { sent: boolean }>,
): AvisoProximoEnviado["email"] {
  if (r.status === "rejected") return "error";
  if ("skipped" in r.value) return "omitido";
  return r.value.sent ? "enviado" : "error";
}

function whatsappOutcome(
  r: PromiseSettledResult<{ skipped: true } | { ok: boolean; skipped?: boolean }>,
): AvisoProximoEnviado["whatsapp"] {
  if (r.status === "rejected") return "error";
  const v = r.value;
  if ("ok" in v && v.ok) return "enviado";
  if (v.skipped) return "omitido";
  return "error";
}

/**
 * Aviso "Tu pedido está cerca" a las primeras paradas pendientes del chofer.
 *
 * - Toma las rutas EN_CURSO de hoy (AR) del chofer y ordena las paradas
 *   pendientes como las ve el chofer (ver `ordenarParadasPendientes`).
 * - De las primeras `AVISO_PROXIMO_PARADAS` (3), avisa a las EN_CAMINO con
 *   `avisoProximoAt` nulo, por email y WhatsApp (si está habilitado).
 * - Idempotente: cada envío se "reclama" con un updateMany condicionado a
 *   `avisoProximoAt: null`, así dos llamadas simultáneas no duplican el aviso.
 *   Es at-most-once: si el envío del mensaje falla no se reintenta.
 *
 * Llamar después de "Salir a ruta", de cada entrega/fallido y de "Reintentar más tarde".
 */
export async function avisarParadasProximas(
  choferId: string,
  opts?: { now?: Date; paradas?: number },
): Promise<AvisarParadasProximasResult> {
  const now = opts?.now ?? new Date();

  const rutas = await prisma.ruta.findMany({
    where: {
      choferId,
      estado: "EN_CURSO",
      finishedAt: null,
      fecha: todayRangeAr(now),
    },
    select: {
      id: true,
      createdAt: true,
      envios: {
        select: {
          id: true,
          estado: true,
          orden: true,
          postergadoAt: true,
          avisoProximoAt: true,
        },
      },
    },
  });
  if (rutas.length === 0) return { avisados: [] };

  const rutaIds = rutas.map((r) => r.id);
  // Igual que la lista del chofer: una postergación de un día anterior no cuenta.
  const inicioHoy = startOfTodayAr(now);
  const paradas = rutas.flatMap((r) =>
    r.envios.map((e) => ({
      ...e,
      postergadoAt:
        e.postergadoAt && e.postergadoAt >= inicioHoy ? e.postergadoAt : null,
      rutaCreatedAt: r.createdAt,
    })),
  );

  const seleccion = seleccionarAvisosProximos(
    paradas,
    opts?.paradas ?? AVISO_PROXIMO_PARADAS,
  );
  if (seleccion.length === 0) return { avisados: [] };

  const [{ notifyEnvioProximoEmail }, { notifyEnvioProximo }] = await Promise.all([
    import("@/lib/email/notify-envio"),
    import("@/lib/whatsapp/notify"),
  ]);

  const avisados: AvisoProximoEnviado[] = [];

  for (const { envioId, enviosAntes } of seleccion) {
    // Reclamo atómico: solo una llamada gana el aviso de este envío.
    const claim = await prisma.envio.updateMany({
      where: {
        id: envioId,
        rutaId: { in: rutaIds },
        estado: "EN_CAMINO",
        avisoProximoAt: null,
      },
      data: { avisoProximoAt: new Date() },
    });
    if (claim.count === 0) continue;

    const [email, whatsapp] = await Promise.allSettled([
      notifyEnvioProximoEmail(envioId, enviosAntes),
      notifyEnvioProximo(envioId),
    ]);

    const result: AvisoProximoEnviado = {
      envioId,
      enviosAntes,
      email: emailOutcome(email),
      whatsapp: whatsappOutcome(whatsapp),
    };
    if (result.email === "error" || result.whatsapp === "error") {
      console.error("[aviso-proximo]", envioId, {
        email: email.status === "rejected" ? String(email.reason) : result.email,
        whatsapp:
          whatsapp.status === "rejected" ? String(whatsapp.reason) : result.whatsapp,
      });
    }
    avisados.push(result);
  }

  return { avisados };
}

/**
 * Fire-and-forget. Dentro de un request (server action / route handler) usa
 * `after()` para que el aviso sobreviva al fin de la respuesta en serverless.
 */
export function avisarParadasProximasAsync(choferId: string) {
  const run = () =>
    avisarParadasProximas(choferId).catch((e) => {
      console.error("[aviso-proximo]", choferId, e);
    });
  try {
    after(run);
  } catch {
    void run();
  }
}
