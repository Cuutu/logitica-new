import "server-only";

import { prisma } from "@/lib/prisma";
import type { OnboardingSignals } from "@/lib/onboarding/derive";

function maxDate(dates: Array<Date | null | undefined>): Date | null {
  let best: Date | null = null;
  for (const d of dates) {
    if (!d) continue;
    if (!best || d.getTime() > best.getTime()) best = d;
  }
  return best;
}

/**
 * Reúne señales operativas reales para una logística.
 * Source of truth para reconciliar snapshots.
 */
export async function gatherOnboardingSignals(
  logisticaId: string,
): Promise<OnboardingSignals | null> {
  const logistica = await prisma.logistica.findUnique({
    where: { id: logisticaId },
    select: {
      id: true,
      createdAt: true,
      depositoDireccion: true,
    },
  });
  if (!logistica) return null;

  const [
    adminLogin,
    primeraZona,
    primerCliente,
    primerChofer,
    primerPaquete,
    paquetesCargados,
    primeraRuta,
    primeraEntregaEvento,
    paquetesOperados,
    lastEnvioCreated,
    lastRutaStarted,
    lastEntregaEvento,
    choferCount,
  ] = await Promise.all([
    prisma.user.findFirst({
      where: {
        logisticaId,
        rol: "ADMIN",
        lastLoginAt: { not: null },
      },
      orderBy: { lastLoginAt: "asc" },
      select: { id: true, lastLoginAt: true },
    }),
    prisma.zona.findFirst({
      where: { logisticaId },
      orderBy: { createdAt: "asc" },
      select: { createdAt: true },
    }),
    prisma.cliente.findFirst({
      where: { logisticaId, systemKey: null },
      orderBy: { createdAt: "asc" },
      select: { createdAt: true },
    }),
    prisma.chofer.findFirst({
      where: { logisticaId },
      orderBy: { user: { createdAt: "asc" } },
      select: { user: { select: { createdAt: true } } },
    }),
    prisma.envio.findFirst({
      where: { cliente: { logisticaId } },
      orderBy: { createdAt: "asc" },
      select: { id: true, createdAt: true },
    }),
    prisma.envio.count({
      where: { cliente: { logisticaId }, estado: { not: "CANCELADO" } },
    }),
    prisma.ruta.findFirst({
      where: {
        chofer: { logisticaId },
        estado: { in: ["EN_CURSO", "FINALIZADA"] },
      },
      orderBy: [{ startedAt: "asc" }, { createdAt: "asc" }],
      select: { id: true, startedAt: true, createdAt: true },
    }),
    prisma.eventoEnvio.findFirst({
      where: {
        estado: "ENTREGADO",
        envio: { cliente: { logisticaId } },
      },
      orderBy: { createdAt: "asc" },
      select: { envioId: true, createdAt: true },
    }),
    prisma.envio.count({
      where: { cliente: { logisticaId }, estado: "ENTREGADO" },
    }),
    prisma.envio.findFirst({
      where: { cliente: { logisticaId } },
      orderBy: { createdAt: "desc" },
      select: { createdAt: true },
    }),
    prisma.ruta.findFirst({
      where: {
        chofer: { logisticaId },
        startedAt: { not: null },
      },
      orderBy: { startedAt: "desc" },
      select: { startedAt: true },
    }),
    prisma.eventoEnvio.findFirst({
      where: {
        estado: "ENTREGADO",
        envio: { cliente: { logisticaId } },
      },
      orderBy: { createdAt: "desc" },
      select: { createdAt: true },
    }),
    prisma.chofer.count({ where: { logisticaId, activo: true } }),
  ]);

  const primeraEntregaAt = primeraEntregaEvento?.createdAt ?? null;

  let primerEnvioPostEntregaAt: Date | null = null;
  let primerEnvioPostEntregaId: string | null = null;

  if (primeraEntregaAt) {
    const post = await prisma.envio.findFirst({
      where: {
        cliente: { logisticaId },
        createdAt: { gt: primeraEntregaAt },
      },
      orderBy: { createdAt: "asc" },
      select: { id: true, createdAt: true },
    });
    if (post) {
      primerEnvioPostEntregaAt = post.createdAt;
      primerEnvioPostEntregaId = post.id;
    }
  }

  const depositoConfigured = Boolean(logistica.depositoDireccion?.trim());
  const depositoAt = depositoConfigured ? logistica.createdAt : null;

  const rutaDespachoAt = primeraRuta
    ? (primeraRuta.startedAt ?? primeraRuta.createdAt)
    : null;

  const ultimaOperacionAt = maxDate([
    lastEnvioCreated?.createdAt,
    lastRutaStarted?.startedAt,
    lastEntregaEvento?.createdAt,
  ]);

  return {
    logisticaId: logistica.id,
    createdAt: logistica.createdAt,
    primerAdminLoginAt: adminLogin?.lastLoginAt ?? null,
    primerAdminLoginUserId: adminLogin?.id ?? null,
    depositoConfigured,
    depositoAt,
    primeraZonaAt: primeraZona?.createdAt ?? null,
    primerClienteComercialAt: primerCliente?.createdAt ?? null,
    primerChoferAt: primerChofer?.user.createdAt ?? null,
    primerPaqueteAt: primerPaquete?.createdAt ?? null,
    primerPaqueteId: primerPaquete?.id ?? null,
    paquetesCargados,
    primeraRutaDespachadaAt: rutaDespachoAt,
    primeraRutaId: primeraRuta?.id ?? null,
    primeraEntregaAt,
    primerEnvioEntregadoId: primeraEntregaEvento?.envioId ?? null,
    paquetesOperados,
    primerEnvioPostEntregaAt,
    primerEnvioPostEntregaId,
    ultimaOperacionAt,
    tieneChofer: choferCount > 0,
  };
}
