import { prisma } from "@/lib/prisma";
import { ESTADOS_ABIERTOS } from "@/lib/rutas/pendientes";
import { notifyChoferVentanaPorVencer } from "@/lib/push/notify-chofer";

const ALERTA_MINUTOS = 15;

/**
 * Envía push a choferes con paradas que vencen en ≤15 min y aún no entregadas.
 * Idempotente vía `ventanaAlertSentAt`.
 */
export async function processVentanaAlerts(now = new Date()) {
  const hastaLimite = new Date(now.getTime() + ALERTA_MINUTOS * 60_000);

  const envios = await prisma.envio.findMany({
    where: {
      ventanaHasta: { gt: now, lte: hastaLimite },
      ventanaAlertSentAt: null,
      estado: { in: [...ESTADOS_ABIERTOS] },
      rutaId: { not: null },
    },
    select: {
      id: true,
      destinatario: true,
      ventanaHasta: true,
      ruta: { select: { choferId: true } },
    },
    take: 200,
  });

  if (envios.length === 0) {
    return { checked: 0, notified: 0, marked: 0 };
  }

  const byChofer = new Map<
    string,
    { ids: string[]; nombres: string[]; minutosMin: number }
  >();

  for (const e of envios) {
    const choferId = e.ruta?.choferId;
    if (!choferId || !e.ventanaHasta) continue;
    const minutos = Math.max(
      1,
      Math.ceil((e.ventanaHasta.getTime() - now.getTime()) / 60_000),
    );
    const cur = byChofer.get(choferId) ?? {
      ids: [],
      nombres: [],
      minutosMin: minutos,
    };
    cur.ids.push(e.id);
    cur.nombres.push(e.destinatario);
    cur.minutosMin = Math.min(cur.minutosMin, minutos);
    byChofer.set(choferId, cur);
  }

  let notified = 0;
  const markedIds: string[] = [];

  for (const [choferId, group] of byChofer) {
    notifyChoferVentanaPorVencer(choferId, {
      destinatarios: group.nombres,
      minutos: group.minutosMin,
    });
    notified++;
    markedIds.push(...group.ids);
  }

  if (markedIds.length > 0) {
    await prisma.envio.updateMany({
      where: { id: { in: markedIds } },
      data: { ventanaAlertSentAt: now },
    });
  }

  return {
    checked: envios.length,
    notified,
    marked: markedIds.length,
  };
}
