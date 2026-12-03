import type {
  EstadoEnvio,
  EstadoRutaParada,
  Prisma,
} from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import type { MobileAuthContext } from "@/lib/mobile-driver/auth";
import { MobileDriverError } from "@/lib/mobile-driver/errors";
import {
  addDaysToDateKey,
  AR_OFFSET,
  dateKeyAr,
} from "@/lib/timezone-ar";

const TERMINAL_STOP_STATES: EstadoRutaParada[] = [
  "ENTREGADA",
  "FALLIDA",
  "CANCELADA",
];

interface RouteCommandInput {
  routeId: string;
  expectedVersion: number;
  clientMutationId: string;
  occurredAt: Date;
}

interface RouteMutationResult {
  routeId: string;
  state: "EN_CURSO" | "FINALIZADA";
  version: number;
  startedAt: string | null;
  finishedAt: string | null;
  idempotent: boolean;
}

type TransactionClient = Prisma.TransactionClient;

export function routeStopStateFromLegacy(state: EstadoEnvio): EstadoRutaParada {
  if (state === "EN_CAMINO") return "EN_CAMINO";
  if (state === "ENTREGADO") return "ENTREGADA";
  if (state === "FALLIDO") return "FALLIDA";
  if (state === "REPROGRAMADO" || state === "CANCELADO") return "CANCELADA";
  return "ASIGNADA";
}

export function hasOnlyTerminalStops(states: EstadoRutaParada[]) {
  return states.every((state) => TERMINAL_STOP_STATES.includes(state));
}

export function detectOfflineConflict(input: {
  expectedRouteId: string;
  currentRouteId: string | null;
  currentState: EstadoRutaParada | null;
  removedAt: Date | null;
}) {
  if (!input.currentRouteId || input.currentRouteId !== input.expectedRouteId) {
    return "STOP_REASSIGNED" as const;
  }
  if (input.removedAt || input.currentState === "CANCELADA") {
    return "STOP_CANCELLED" as const;
  }
  if (input.currentState === "ENTREGADA" || input.currentState === "FALLIDA") {
    return "STOP_ALREADY_RESOLVED" as const;
  }
  return null;
}

function dateRange(dateKey: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
    throw new MobileDriverError("INVALID_INPUT");
  }
  const next = addDaysToDateKey(dateKey, 1);
  const gte = new Date(`${dateKey}T00:00:00${AR_OFFSET}`);
  const lt = new Date(`${next}T00:00:00${AR_OFFSET}`);
  if (Number.isNaN(gte.getTime()) || Number.isNaN(lt.getTime())) {
    throw new MobileDriverError("INVALID_INPUT");
  }
  return { gte, lt };
}

function effectiveRouteState(route: {
  estado: "PLANIFICADA" | "EN_CURSO" | "FINALIZADA";
  startedAt: Date | null;
}) {
  if (route.estado === "FINALIZADA") return "FINALIZADA" as const;
  if (route.startedAt) return "EN_CURSO" as const;
  return "PLANIFICADA" as const;
}

export async function getDriverDay(
  auth: MobileAuthContext,
  requestedDate = dateKeyAr(),
) {
  const range = dateRange(requestedDate);
  const routes = await prisma.ruta.findMany({
    where: {
      choferId: auth.choferId,
      fecha: range,
    },
    orderBy: { createdAt: "asc" },
    include: {
      envios: { orderBy: { orden: "asc" } },
      rutaParadas: {
        orderBy: [{ orden: "asc" }, { assignedAt: "asc" }],
        include: { envio: true },
      },
    },
  });

  const sections = routes.map((route) => {
    const activeParadas = route.rutaParadas.filter((stop) => !stop.removedAt);
    const materializedIds = new Set(activeParadas.map((stop) => stop.envioId));
    const materialized = activeParadas.map((stop) => ({
      id: stop.id,
      envioId: stop.envioId,
      order: stop.orden,
      state: stop.estado,
      recipient: stop.envio.destinatario,
      address: stop.envio.direccion,
      phone: stop.envio.telefono,
      notes: stop.envio.notasEntrega,
      windowFrom: stop.envio.ventanaDesde?.toISOString() ?? null,
      windowTo: stop.envio.ventanaHasta?.toISOString() ?? null,
      latitude: stop.envio.lat,
      longitude: stop.envio.lng,
      version: stop.version,
      source: "HISTORICAL" as const,
    }));
    const legacy = route.envios
      .filter((envio) => !materializedIds.has(envio.id))
      .map((envio) => ({
        id: `legacy:${route.id}:${envio.id}`,
        envioId: envio.id,
        order: envio.orden,
        state: routeStopStateFromLegacy(envio.estado),
        recipient: envio.destinatario,
        address: envio.direccion,
        phone: envio.telefono,
        notes: envio.notasEntrega,
        windowFrom: envio.ventanaDesde?.toISOString() ?? null,
        windowTo: envio.ventanaHasta?.toISOString() ?? null,
        latitude: envio.lat,
        longitude: envio.lng,
        version: 0,
        source: "LEGACY" as const,
      }));
    const stops = [...materialized, ...legacy].sort(
      (a, b) => (a.order ?? 999_999) - (b.order ?? 999_999),
    );

    return {
      id: route.id,
      date: requestedDate,
      state: effectiveRouteState(route),
      version: route.version,
      startedAt: route.startedAt?.toISOString() ?? null,
      finishedAt: route.finishedAt?.toISOString() ?? null,
      stops,
      summary: {
        total: stops.length,
        terminal: stops.filter((stop) =>
          TERMINAL_STOP_STATES.includes(stop.state),
        ).length,
        open: stops.filter(
          (stop) => !TERMINAL_STOP_STATES.includes(stop.state),
        ).length,
      },
    };
  });

  return {
    date: requestedDate,
    routes: sections,
    summary: {
      totalRoutes: sections.length,
      activeRoutes: sections.filter((route) => route.state === "EN_CURSO").length,
      totalStops: sections.reduce((sum, route) => sum + route.summary.total, 0),
      openStops: sections.reduce((sum, route) => sum + route.summary.open, 0),
    },
  };
}

async function materializeLegacyStops(
  tx: TransactionClient,
  route: {
    id: string;
    envios: Array<{ id: string; orden: number | null; estado: EstadoEnvio }>;
  },
) {
  if (route.envios.length === 0) return;
  await tx.rutaParada.createMany({
    data: route.envios.map((envio) => ({
      rutaId: route.id,
      envioId: envio.id,
      orden: envio.orden,
      estado: routeStopStateFromLegacy(envio.estado),
      ...(envio.estado === "EN_CAMINO" ? { startedAt: new Date() } : {}),
      ...(["ENTREGADO", "FALLIDO", "REPROGRAMADO"].includes(envio.estado)
        ? { resolvedAt: new Date() }
        : {}),
    })),
    skipDuplicates: true,
  });
}

function parseStoredResult(result: Prisma.JsonValue | null): RouteMutationResult | null {
  if (!result || typeof result !== "object" || Array.isArray(result)) return null;
  const value = result as Record<string, Prisma.JsonValue>;
  if (
    typeof value.routeId !== "string" ||
    typeof value.version !== "number" ||
    (value.state !== "EN_CURSO" && value.state !== "FINALIZADA")
  ) {
    return null;
  }
  return {
    routeId: value.routeId,
    state: value.state,
    version: value.version,
    startedAt: typeof value.startedAt === "string" ? value.startedAt : null,
    finishedAt: typeof value.finishedAt === "string" ? value.finishedAt : null,
    idempotent: true,
  };
}

function routeResultJson(result: RouteMutationResult): Prisma.InputJsonObject {
  return {
    routeId: result.routeId,
    state: result.state,
    version: result.version,
    startedAt: result.startedAt,
    finishedAt: result.finishedAt,
    idempotent: result.idempotent,
  };
}

async function existingCommandResult(
  tx: TransactionClient,
  auth: MobileAuthContext,
  input: RouteCommandInput,
  type: "START_ROUTE" | "FINISH_ROUTE",
) {
  const existing = await tx.mobileCommand.findUnique({
    where: {
      choferId_clientMutationId: {
        choferId: auth.choferId,
        clientMutationId: input.clientMutationId,
      },
    },
  });
  if (!existing) return null;
  if (existing.type !== type || existing.rutaId !== input.routeId) {
    throw new MobileDriverError("IDEMPOTENCY_CONFLICT");
  }
  const result = parseStoredResult(existing.result);
  if (existing.status === "APPLIED" && result) return result;
  throw new MobileDriverError("IDEMPOTENCY_CONFLICT");
}

function isUniqueConstraintError(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === "P2002"
  );
}

function isSerializableConflict(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === "P2034"
  );
}

async function recoverConcurrentResult(
  auth: MobileAuthContext,
  input: RouteCommandInput,
  type: "START_ROUTE" | "FINISH_ROUTE",
) {
  const existing = await prisma.mobileCommand.findUnique({
    where: {
      choferId_clientMutationId: {
        choferId: auth.choferId,
        clientMutationId: input.clientMutationId,
      },
    },
  });
  if (existing?.type === type && existing.rutaId === input.routeId) {
    const result = parseStoredResult(existing.result);
    if (existing.status === "APPLIED" && result) return result;
  }
  return null;
}

export async function startDriverRoute(
  auth: MobileAuthContext,
  input: RouteCommandInput,
) {
  try {
    return await prisma.$transaction(
      async (tx) => {
        const previous = await existingCommandResult(tx, auth, input, "START_ROUTE");
        if (previous) return previous;

        const route = await tx.ruta.findFirst({
          where: { id: input.routeId, choferId: auth.choferId },
          include: { envios: true },
        });
        if (!route) throw new MobileDriverError("NOT_FOUND");
        if (route.estado === "FINALIZADA" || route.finishedAt) {
          throw new MobileDriverError("INVALID_ROUTE_STATE");
        }
        if (route.startedAt || route.envios.length === 0) {
          throw new MobileDriverError("INVALID_ROUTE_STATE");
        }
        if (route.version !== input.expectedVersion) {
          throw new MobileDriverError("VERSION_CONFLICT");
        }

        const active = await tx.ruta.findFirst({
          where: {
            choferId: auth.choferId,
            estado: "EN_CURSO",
            startedAt: { not: null },
            finishedAt: null,
            id: { not: route.id },
          },
          select: { id: true },
        });
        if (active) throw new MobileDriverError("ACTIVE_ROUTE_EXISTS");

        await tx.mobileCommand.create({
          data: {
            clientMutationId: input.clientMutationId,
            choferId: auth.choferId,
            deviceId: auth.deviceId,
            rutaId: route.id,
            type: "START_ROUTE",
            occurredAt: input.occurredAt,
          },
        });

        await materializeLegacyStops(tx, route);
        const now = new Date();
        const updated = await tx.ruta.updateMany({
          where: { id: route.id, version: input.expectedVersion },
          data: {
            estado: "EN_CURSO",
            startedAt: route.startedAt ?? now,
            startedByUserId: route.startedByUserId ?? auth.userId,
            version: { increment: 1 },
          },
        });
        if (updated.count !== 1) throw new MobileDriverError("VERSION_CONFLICT");

        const assigned = route.envios.filter((envio) => envio.estado === "ASIGNADO");
        for (const envio of assigned) {
          await tx.eventoEnvio.create({
            data: {
              envioId: envio.id,
              estado: "EN_CAMINO",
              nota: "Salió a repartir",
            },
          });
        }
        if (assigned.length > 0) {
          await tx.envio.updateMany({
            where: { id: { in: assigned.map((envio) => envio.id) }, estado: "ASIGNADO" },
            data: { estado: "EN_CAMINO" },
          });
        }
        await tx.rutaParada.updateMany({
          where: { rutaId: route.id, estado: "ASIGNADA" },
          data: { estado: "EN_CAMINO", startedAt: now, version: { increment: 1 } },
        });

        const result: RouteMutationResult = {
          routeId: route.id,
          state: "EN_CURSO",
          version: route.version + 1,
          startedAt: (route.startedAt ?? now).toISOString(),
          finishedAt: null,
          idempotent: false,
        };
        await tx.mobileCommand.update({
          where: {
            choferId_clientMutationId: {
              choferId: auth.choferId,
              clientMutationId: input.clientMutationId,
            },
          },
          data: { status: "APPLIED", result: routeResultJson(result) },
        });
        return result;
      },
      { isolationLevel: "Serializable" },
    );
  } catch (error) {
    if (isUniqueConstraintError(error) || isSerializableConflict(error)) {
      const recovered = await recoverConcurrentResult(auth, input, "START_ROUTE");
      if (recovered) return recovered;
      const active = await prisma.ruta.findFirst({
        where: {
          choferId: auth.choferId,
          estado: "EN_CURSO",
          startedAt: { not: null },
          finishedAt: null,
          id: { not: input.routeId },
        },
        select: { id: true },
      });
      if (active) throw new MobileDriverError("ACTIVE_ROUTE_EXISTS");
      if (isSerializableConflict(error)) {
        throw new MobileDriverError("VERSION_CONFLICT");
      }
    }
    throw error;
  }
}

export async function finishDriverRoute(
  auth: MobileAuthContext,
  input: RouteCommandInput,
) {
  try {
    return await prisma.$transaction(
      async (tx) => {
        const previous = await existingCommandResult(tx, auth, input, "FINISH_ROUTE");
        if (previous) return previous;

        const route = await tx.ruta.findFirst({
          where: { id: input.routeId, choferId: auth.choferId },
          include: { envios: true },
        });
        if (!route) throw new MobileDriverError("NOT_FOUND");
        if (route.estado !== "EN_CURSO" || !route.startedAt || route.finishedAt) {
          throw new MobileDriverError("INVALID_ROUTE_STATE");
        }
        if (route.version !== input.expectedVersion) {
          throw new MobileDriverError("VERSION_CONFLICT");
        }

        await materializeLegacyStops(tx, route);
        const stops = await tx.rutaParada.findMany({
          where: { rutaId: route.id, removedAt: null },
          select: { id: true, estado: true, envio: { select: { estado: true } } },
        });
        for (const stop of stops) {
          const legacyState = routeStopStateFromLegacy(stop.envio.estado);
          if (
            TERMINAL_STOP_STATES.includes(legacyState) &&
            !TERMINAL_STOP_STATES.includes(stop.estado)
          ) {
            await tx.rutaParada.update({
              where: { id: stop.id },
              data: {
                estado: legacyState,
                resolvedAt: new Date(),
                version: { increment: 1 },
              },
            });
            stop.estado = legacyState;
          }
        }
        const openStops = stops.filter(
          (stop) => !TERMINAL_STOP_STATES.includes(stop.estado),
        );
        if (openStops.length > 0) {
          throw new MobileDriverError("OPEN_STOPS", {
            details: { count: openStops.length },
          });
        }

        await tx.mobileCommand.create({
          data: {
            clientMutationId: input.clientMutationId,
            choferId: auth.choferId,
            deviceId: auth.deviceId,
            rutaId: route.id,
            type: "FINISH_ROUTE",
            occurredAt: input.occurredAt,
          },
        });

        const now = new Date();
        const updated = await tx.ruta.updateMany({
          where: { id: route.id, version: input.expectedVersion },
          data: {
            estado: "FINALIZADA",
            finishedAt: now,
            finishedByUserId: auth.userId,
            version: { increment: 1 },
          },
        });
        if (updated.count !== 1) throw new MobileDriverError("VERSION_CONFLICT");

        const result: RouteMutationResult = {
          routeId: route.id,
          state: "FINALIZADA",
          version: route.version + 1,
          startedAt: route.startedAt.toISOString(),
          finishedAt: now.toISOString(),
          idempotent: false,
        };
        await tx.mobileCommand.update({
          where: {
            choferId_clientMutationId: {
              choferId: auth.choferId,
              clientMutationId: input.clientMutationId,
            },
          },
          data: { status: "APPLIED", result: routeResultJson(result) },
        });
        return result;
      },
      { isolationLevel: "Serializable" },
    );
  } catch (error) {
    if (isUniqueConstraintError(error) || isSerializableConflict(error)) {
      const recovered = await recoverConcurrentResult(auth, input, "FINISH_ROUTE");
      if (recovered) return recovered;
      if (isSerializableConflict(error)) {
        throw new MobileDriverError("VERSION_CONFLICT");
      }
    }
    throw error;
  }
}

export async function createOperationalConflict(input: {
  mobileCommandId: string;
  routeId?: string;
  routeStopId?: string;
  reasonCode: string;
  serverSnapshot: Prisma.InputJsonValue;
  driverSnapshot: Prisma.InputJsonValue;
}) {
  assertNoSensitiveConflictFields(input.serverSnapshot);
  assertNoSensitiveConflictFields(input.driverSnapshot);
  return prisma.$transaction(async (tx) => {
    const conflict = await tx.operationalConflict.upsert({
      where: { mobileCommandId: input.mobileCommandId },
      create: {
        mobileCommandId: input.mobileCommandId,
        rutaId: input.routeId,
        routeStopId: input.routeStopId,
        reasonCode: input.reasonCode,
        serverSnapshot: input.serverSnapshot,
        driverSnapshot: input.driverSnapshot,
      },
      update: {},
    });
    await tx.mobileCommand.update({
      where: { id: input.mobileCommandId },
      data: { status: "CONFLICT" },
    });
    return conflict;
  });
}

const SENSITIVE_CONFLICT_KEY =
  /^(dni|document(Number|Id)?|recipientFullName|photo(StorageKey|Url|Bytes|Base64))$/i;

export function assertNoSensitiveConflictFields(value: Prisma.InputJsonValue) {
  const visit = (current: Prisma.InputJsonValue): void => {
    if (Array.isArray(current)) {
      current.forEach(visit);
      return;
    }
    if (current && typeof current === "object") {
      for (const [key, nested] of Object.entries(current)) {
        if (SENSITIVE_CONFLICT_KEY.test(key)) {
          throw new MobileDriverError("INVALID_INPUT");
        }
        visit(nested as Prisma.InputJsonValue);
      }
    }
  };
  visit(value);
}
