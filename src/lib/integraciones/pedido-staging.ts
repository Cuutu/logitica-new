import { prisma } from "@/lib/prisma";
import { geocodeAddress } from "@/lib/geocoding";
import { backfillEnvioCoords } from "@/lib/import-geocode";
import { normalizeFulfillmentKey } from "@/lib/tiendanube/results";
import type {
  EnvioOrigen,
  IntegracionPlataforma,
  PedidoIntegracion,
  PedidoIntegracionEstado,
} from "@/generated/prisma/client";
import { Prisma } from "@/generated/prisma/client";

export type StagingPedidoInput = {
  clienteId: string;
  integracionId: string;
  plataforma: IntegracionPlataforma;
  externalId: string;
  externalFulfillmentId?: string | null;
  externalOrderNumber?: string | null;
  destinatario: string;
  telefono?: string | null;
  email?: string | null;
  direccion: string;
  notasEntrega?: string | null;
};

export type UpsertStagingResult =
  | { kind: "created"; pedido: PedidoIntegracion }
  | { kind: "updated"; pedido: PedidoIntegracion }
  | { kind: "noop"; pedido: PedidoIntegracion };

function fulfillmentKey(id: string | null | undefined) {
  return normalizeFulfillmentKey(id);
}

export async function findPedidoByExternal(
  integracionId: string,
  externalId: string,
  fulfillmentId: string | null | undefined,
) {
  return prisma.pedidoIntegracion.findUnique({
    where: {
      integracionId_externalId_externalFulfillmentId: {
        integracionId,
        externalId,
        externalFulfillmentId: fulfillmentKey(fulfillmentId),
      },
    },
  });
}

export async function listPedidosForOrder(
  integracionId: string,
  externalId: string,
) {
  return prisma.pedidoIntegracion.findMany({
    where: { integracionId, externalId },
  });
}

/**
 * Upsert en bandeja. No crea Envio.
 * Si ya fue ENVIADO, no-op (el Envio se actualiza por otro path).
 */
export async function upsertPedidoStaging(
  input: StagingPedidoInput,
): Promise<UpsertStagingResult> {
  const externalFulfillmentId = fulfillmentKey(input.externalFulfillmentId);
  const existing = await findPedidoByExternal(
    input.integracionId,
    input.externalId,
    externalFulfillmentId,
  );

  const data = {
    destinatario: input.destinatario,
    telefono: input.telefono ?? null,
    email: input.email ?? null,
    direccion: input.direccion,
    notasEntrega: input.notasEntrega ?? null,
    externalOrderNumber: input.externalOrderNumber ?? null,
  };

  if (existing) {
    if (existing.estado === "ENVIADO") {
      return { kind: "noop", pedido: existing };
    }

    const reopen =
      existing.estado === "CANCELADO" || existing.estado === "DESCARTADO";

    const pedido = await prisma.pedidoIntegracion.update({
      where: { id: existing.id },
      data: {
        ...data,
        ...(reopen
          ? {
              estado: "PENDIENTE_REVISION" satisfies PedidoIntegracionEstado,
              canceladoMotivo: null,
              canceladoAt: null,
              envioId: null,
              enviadoAt: null,
            }
          : {}),
      },
    });

    return { kind: "updated", pedido };
  }

  try {
    const pedido = await prisma.pedidoIntegracion.create({
      data: {
        clienteId: input.clienteId,
        integracionId: input.integracionId,
        plataforma: input.plataforma,
        externalId: input.externalId,
        externalFulfillmentId,
        ...data,
        estado: "PENDIENTE_REVISION",
      },
    });
    return { kind: "created", pedido };
  } catch (err) {
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === "P2002"
    ) {
      const again = await findPedidoByExternal(
        input.integracionId,
        input.externalId,
        externalFulfillmentId,
      );
      if (again) return { kind: "noop", pedido: again };
    }
    throw err;
  }
}

export async function cancelPedidoStaging(
  pedido: { id: string; estado: PedidoIntegracionEstado },
  motivo: string,
): Promise<"cancelled" | "noop"> {
  if (pedido.estado === "CANCELADO" || pedido.estado === "ENVIADO") {
    return "noop";
  }
  if (pedido.estado !== "PENDIENTE_REVISION" && pedido.estado !== "DESCARTADO") {
    return "noop";
  }

  await prisma.pedidoIntegracion.update({
    where: { id: pedido.id },
    data: {
      estado: "CANCELADO",
      canceladoMotivo: motivo,
      canceladoAt: new Date(),
    },
  });
  return "cancelled";
}

export type EnviarPedidosResult = {
  created: number;
  skipped: number;
  errors: string[];
  envioIds: string[];
};

/**
 * Cliente confirma → crea Envio PENDIENTE y marca pedido ENVIADO.
 */
export async function enviarPedidosALogistica(
  clienteId: string,
  ids: string[],
): Promise<EnviarPedidosResult> {
  const uniqueIds = [...new Set(ids.filter(Boolean))];
  if (!uniqueIds.length) {
    return { created: 0, skipped: 0, errors: ["Nada seleccionado"], envioIds: [] };
  }

  const pedidos = await prisma.pedidoIntegracion.findMany({
    where: {
      id: { in: uniqueIds },
      clienteId,
      estado: "PENDIENTE_REVISION",
    },
  });

  const found = new Set(pedidos.map((p) => p.id));
  const errors: string[] = [];
  for (const id of uniqueIds) {
    if (!found.has(id)) {
      errors.push(`Pedido ${id.slice(0, 8)}… no disponible`);
    }
  }

  const envioIds: string[] = [];
  let created = 0;
  let skipped = 0;

  for (const pedido of pedidos) {
    const origen = pedido.plataforma as EnvioOrigen;
    const fulfillmentKeyValue = fulfillmentKey(pedido.externalFulfillmentId);

    const existingEnvio = await prisma.envio.findUnique({
      where: {
        integracionId_externalId_externalFulfillmentId: {
          integracionId: pedido.integracionId,
          externalId: pedido.externalId,
          externalFulfillmentId: fulfillmentKeyValue,
        },
      },
      select: { id: true },
    });

    if (existingEnvio) {
      await prisma.pedidoIntegracion.update({
        where: { id: pedido.id },
        data: {
          estado: "ENVIADO",
          envioId: existingEnvio.id,
          enviadoAt: new Date(),
        },
      });
      skipped += 1;
      envioIds.push(existingEnvio.id);
      continue;
    }

    try {
      const coords = await geocodeAddress(pedido.direccion);
      const envio = await prisma.$transaction(async (tx) => {
        const createdEnvio = await tx.envio.create({
          data: {
            clienteId: pedido.clienteId,
            integracionId: pedido.integracionId,
            externalId: pedido.externalId,
            externalFulfillmentId: fulfillmentKeyValue,
            externalOrderNumber: pedido.externalOrderNumber,
            origen,
            destinatario: pedido.destinatario,
            telefono: pedido.telefono,
            email: pedido.email,
            direccion: pedido.direccion,
            lat: coords?.lat ?? null,
            lng: coords?.lng ?? null,
            notasEntrega: pedido.notasEntrega,
            estado: "PENDIENTE",
          },
        });

        await tx.pedidoIntegracion.update({
          where: { id: pedido.id },
          data: {
            estado: "ENVIADO",
            envioId: createdEnvio.id,
            enviadoAt: new Date(),
          },
        });

        return createdEnvio;
      });

      void import("@/lib/notifications/envio").then((m) =>
        m.notifyEnvioCreadoAsync(envio.id),
      );
      envioIds.push(envio.id);
      created += 1;
    } catch (err) {
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === "P2002"
      ) {
        skipped += 1;
        continue;
      }
      errors.push(
        `#${pedido.externalOrderNumber ?? pedido.externalId}: ${
          err instanceof Error ? err.message : "Error al crear envío"
        }`,
      );
    }
  }

  if (envioIds.length) {
    backfillEnvioCoords(envioIds);
  }

  return { created, skipped, errors, envioIds };
}
