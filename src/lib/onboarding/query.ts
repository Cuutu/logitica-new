import "server-only";

import { prisma } from "@/lib/prisma";
import { ensureLogisticaOnboarding } from "@/lib/onboarding/reconcile";
import type {
  CanalIngresoEsperado,
  EstadoOnboarding,
  OnboardingRiesgo,
} from "@/generated/prisma/client";

export type OnboardingListFilters = {
  q?: string;
  estado?: EstadoOnboarding | "TODOS";
  riesgo?: OnboardingRiesgo | "TODOS";
  responsableId?: string | "TODOS";
  canal?: CanalIngresoEsperado | "TODOS";
  desde?: Date;
  hasta?: Date;
};

export type OnboardingListRow = {
  id: string;
  logisticaId: string;
  nombre: string;
  slug: string;
  activa: boolean;
  estado: EstadoOnboarding;
  hitoAlcanzado: EstadoOnboarding;
  porcentajeAvance: number;
  pasoBloqueado: EstadoOnboarding | null;
  riesgoNivel: OnboardingRiesgo;
  enRiesgoMotivo: string | null;
  precioPorEntrega: number;
  volumenMensualEstimado: number | null;
  canalIngresoEsperado: CanalIngresoEsperado | null;
  responsableComercialNombre: string | null;
  responsableComercialUserId: string | null;
  adminNombre: string | null;
  adminEmail: string | null;
  createdAt: Date;
  ultimaOperacionAt: Date | null;
  primeraEntregaAt: Date | null;
  clienteActivoAt: Date | null;
  recurrenteDentroVentana: boolean | null;
  diasHastaReoperacion: number | null;
  paquetesOperados: number;
  paquetesCargados: number;
  proximaAccion: string | null;
  accionesPendientes: number;
  prioridad: number;
};

function prioridadScore(row: {
  riesgoNivel: OnboardingRiesgo;
  estado: EstadoOnboarding;
  accionesPendientes: number;
  ultimaOperacionAt: Date | null;
  createdAt: Date;
}): number {
  let score = 0;
  if (row.riesgoNivel === "ALTO") score += 300;
  else if (row.riesgoNivel === "MEDIO") score += 180;
  if (row.estado === "CLIENTE_EN_RIESGO") score += 120;
  score += Math.min(80, row.accionesPendientes * 20);
  const anchor = row.ultimaOperacionAt ?? row.createdAt;
  const daysIdle = (Date.now() - anchor.getTime()) / (24 * 60 * 60 * 1000);
  score += Math.min(100, Math.floor(daysIdle));
  return score;
}

export async function getOnboardingKpis() {
  const [
    cuentasCreadas,
    accesos,
    conPaquete,
    conRuta,
    conEntrega,
    activos,
    activadasDentroVentana,
    activadasFueraVentana,
    activasEnRiesgoInactividad,
    recuperadasPostAlerta,
    enRiesgo,
    accionesPendientes,
    accionesResueltas,
    accionesDescartadas,
    conPrimeraEntrega,
  ] = await Promise.all([
    prisma.logisticaOnboarding.count(),
    prisma.logisticaOnboarding.count({
      where: {
        hitoAlcanzado: {
          in: [
            "ACCESO_ACTIVADO",
            "CONFIGURACION_INICIADA",
            "PRIMER_PAQUETE_CARGADO",
            "PRIMERA_RUTA_DESPACHADA",
            "PRIMERA_ENTREGA_COMPLETADA",
            "CLIENTE_ACTIVO",
          ],
        },
      },
    }),
    prisma.logisticaOnboarding.count({
      where: {
        hitoAlcanzado: {
          in: [
            "PRIMER_PAQUETE_CARGADO",
            "PRIMERA_RUTA_DESPACHADA",
            "PRIMERA_ENTREGA_COMPLETADA",
            "CLIENTE_ACTIVO",
          ],
        },
      },
    }),
    prisma.logisticaOnboarding.count({
      where: {
        hitoAlcanzado: {
          in: [
            "PRIMERA_RUTA_DESPACHADA",
            "PRIMERA_ENTREGA_COMPLETADA",
            "CLIENTE_ACTIVO",
          ],
        },
      },
    }),
    prisma.logisticaOnboarding.count({
      where: {
        hitoAlcanzado: {
          in: ["PRIMERA_ENTREGA_COMPLETADA", "CLIENTE_ACTIVO"],
        },
      },
    }),
    prisma.logisticaOnboarding.count({
      where: { hitoAlcanzado: "CLIENTE_ACTIVO" },
    }),
    prisma.logisticaOnboarding.count({
      where: {
        hitoAlcanzado: "CLIENTE_ACTIVO",
        recurrenteDentroVentana: true,
      },
    }),
    prisma.logisticaOnboarding.count({
      where: {
        hitoAlcanzado: "CLIENTE_ACTIVO",
        recurrenteDentroVentana: false,
      },
    }),
    prisma.logisticaOnboarding.count({
      where: {
        hitoAlcanzado: "CLIENTE_ACTIVO",
        estado: "CLIENTE_EN_RIESGO",
      },
    }),
    prisma.onboardingEvento.count({
      where: {
        senal: {
          in: ["RECUPERACION_SIN_REOPERAR", "RECUPERACION_ACTIVO_INACTIVO"],
        },
      },
    }),
    prisma.logisticaOnboarding.count({
      where: { estado: "CLIENTE_EN_RIESGO" },
    }),
    prisma.onboardingAccion.count({ where: { estado: "PENDIENTE" } }),
    prisma.onboardingAccion.count({ where: { estado: "RESUELTA" } }),
    prisma.onboardingAccion.count({ where: { estado: "DESCARTADA" } }),
    prisma.logisticaOnboarding.findMany({
      where: { primeraEntregaAt: { not: null } },
      select: {
        createdAt: true,
        primeraEntregaAt: true,
        logistica: { select: { createdAt: true } },
      },
    }),
  ]);

  const delays = conPrimeraEntrega
    .map((r) => {
      const start = r.logistica.createdAt.getTime();
      const end = r.primeraEntregaAt!.getTime();
      return (end - start) / (24 * 60 * 60 * 1000);
    })
    .sort((a, b) => a - b);

  const avg =
    delays.length > 0
      ? delays.reduce((a, b) => a + b, 0) / delays.length
      : null;
  const median =
    delays.length > 0
      ? delays.length % 2 === 1
        ? delays[(delays.length - 1) / 2]!
        : (delays[delays.length / 2 - 1]! + delays[delays.length / 2]!) / 2
      : null;

  const conversionPrimeraEntrega =
    cuentasCreadas > 0 ? conEntrega / cuentasCreadas : 0;

  const porEstado = await prisma.logisticaOnboarding.groupBy({
    by: ["estado"],
    _count: { _all: true },
  });

  const porHito = await prisma.logisticaOnboarding.groupBy({
    by: ["hitoAlcanzado"],
    _count: { _all: true },
  });

  return {
    cuentasCreadas,
    accesosActivados: accesos,
    conPrimerPaquete: conPaquete,
    conPrimeraRuta: conRuta,
    conPrimeraEntrega: conEntrega,
    clientesActivos: activos,
    activadasDentroVentana,
    activadasFueraVentana,
    activasEnRiesgoInactividad,
    recuperadasPostAlerta,
    enRiesgo,
    accionesPendientes,
    accionesResueltas,
    accionesDescartadas,
    tiempoMedioDias: avg,
    tiempoMedianoDias: median,
    conversionPrimeraEntrega,
    porEstado: Object.fromEntries(
      porEstado.map((r) => [r.estado, r._count._all]),
    ) as Record<string, number>,
    porHito: Object.fromEntries(
      porHito.map((r) => [r.hitoAlcanzado, r._count._all]),
    ) as Record<string, number>,
  };
}

export async function getOnboardingList(
  filters: OnboardingListFilters = {},
): Promise<OnboardingListRow[]> {
  // Asegura filas para logísticas sin snapshot aún
  const missing = await prisma.logistica.findMany({
    where: { onboarding: null },
    select: { id: true },
    take: 100,
  });
  for (const m of missing) {
    await ensureLogisticaOnboarding(m.id);
  }

  const rows = await prisma.logisticaOnboarding.findMany({
    where: {
      ...(filters.estado && filters.estado !== "TODOS"
        ? { estado: filters.estado }
        : {}),
      ...(filters.riesgo && filters.riesgo !== "TODOS"
        ? { riesgoNivel: filters.riesgo }
        : {}),
      ...(filters.responsableId && filters.responsableId !== "TODOS"
        ? { responsableComercialUserId: filters.responsableId }
        : {}),
      ...(filters.canal && filters.canal !== "TODOS"
        ? { canalIngresoEsperado: filters.canal }
        : {}),
      ...(filters.desde || filters.hasta
        ? {
            logistica: {
              createdAt: {
                ...(filters.desde ? { gte: filters.desde } : {}),
                ...(filters.hasta ? { lte: filters.hasta } : {}),
              },
            },
          }
        : {}),
      ...(filters.q?.trim()
        ? {
            logistica: {
              OR: [
                {
                  nombre: {
                    contains: filters.q.trim(),
                    mode: "insensitive",
                  },
                },
                {
                  slug: {
                    contains: filters.q.trim(),
                    mode: "insensitive",
                  },
                },
              ],
            },
          }
        : {}),
    },
    include: {
      logistica: {
        select: {
          id: true,
          nombre: true,
          slug: true,
          activa: true,
          createdAt: true,
          precioPorEntrega: true,
          users: {
            where: { rol: "ADMIN" },
            orderBy: { createdAt: "asc" },
            take: 1,
            select: { nombre: true, email: true },
          },
        },
      },
      responsableComercial: { select: { id: true, nombre: true } },
      _count: {
        select: { acciones: { where: { estado: "PENDIENTE" } } },
      },
    },
  });

  const mapped: OnboardingListRow[] = rows.map((r) => {
    const base = {
      id: r.id,
      logisticaId: r.logisticaId,
      nombre: r.logistica.nombre,
      slug: r.logistica.slug,
      activa: r.logistica.activa,
      estado: r.estado,
      hitoAlcanzado: r.hitoAlcanzado,
      porcentajeAvance: r.porcentajeAvance,
      pasoBloqueado: r.pasoBloqueado,
      riesgoNivel: r.riesgoNivel,
      enRiesgoMotivo: r.enRiesgoMotivo,
      precioPorEntrega: Number(r.logistica.precioPorEntrega),
      volumenMensualEstimado: r.volumenMensualEstimado,
      canalIngresoEsperado: r.canalIngresoEsperado,
      responsableComercialNombre: r.responsableComercial?.nombre ?? null,
      responsableComercialUserId: r.responsableComercialUserId,
      adminNombre: r.logistica.users[0]?.nombre ?? null,
      adminEmail: r.logistica.users[0]?.email ?? null,
      createdAt: r.logistica.createdAt,
      ultimaOperacionAt: r.ultimaOperacionAt,
      primeraEntregaAt: r.primeraEntregaAt,
      clienteActivoAt: r.clienteActivoAt,
      recurrenteDentroVentana: r.recurrenteDentroVentana,
      diasHastaReoperacion: r.diasHastaReoperacion,
      paquetesOperados: r.paquetesOperados,
      paquetesCargados: r.paquetesCargados,
      proximaAccion: r.proximaAccion,
      accionesPendientes: r._count.acciones,
      prioridad: 0,
    };
    return {
      ...base,
      prioridad: prioridadScore(base),
    };
  });

  mapped.sort((a, b) => b.prioridad - a.prioridad);
  return mapped;
}

export async function getOnboardingDetail(logisticaId: string) {
  await ensureLogisticaOnboarding(logisticaId);

  const row = await prisma.logisticaOnboarding.findUnique({
    where: { logisticaId },
    include: {
      logistica: {
        select: {
          id: true,
          nombre: true,
          slug: true,
          activa: true,
          createdAt: true,
          precioPorEntrega: true,
          depositoDireccion: true,
          users: {
            where: { rol: "ADMIN" },
            orderBy: { createdAt: "asc" },
            take: 3,
            select: {
              id: true,
              nombre: true,
              email: true,
              lastLoginAt: true,
              createdAt: true,
            },
          },
        },
      },
      responsableComercial: {
        select: { id: true, nombre: true, email: true },
      },
      eventos: { orderBy: { createdAt: "asc" }, take: 100 },
      acciones: { orderBy: { disparadaAt: "desc" }, take: 50 },
    },
  });

  if (!row) return null;

  const comerciales = await prisma.user.findMany({
    where: { rol: "SUPERADMIN", activo: true },
    select: { id: true, nombre: true, email: true },
    orderBy: { nombre: "asc" },
  });

  const diasHastaPrimeraEntrega =
    row.primeraEntregaAt != null
      ? Math.max(
          0,
          Math.round(
            (row.primeraEntregaAt.getTime() -
              row.logistica.createdAt.getTime()) /
              (24 * 60 * 60 * 1000),
          ),
        )
      : null;

  return {
    ...row,
    precioPorEntrega: Number(row.logistica.precioPorEntrega),
    diasHastaPrimeraEntrega,
    comerciales,
  };
}

export async function listSuperadminComerciales() {
  return prisma.user.findMany({
    where: { rol: "SUPERADMIN", activo: true },
    select: { id: true, nombre: true, email: true },
    orderBy: { nombre: "asc" },
  });
}
