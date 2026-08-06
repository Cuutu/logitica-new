/**
 * Dry-run / cleanup acotado de residuos `tn-preflight-*`.
 *
 * Uso:
 *   npx tsx scripts/tn-preflight-cleanup.ts           # dry-run (default)
 *   npx tsx scripts/tn-preflight-cleanup.ts --execute  # borra solo matches exactos
 *
 * NO ejecutar --execute sin confirmación humana.
 */
import "dotenv/config";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { normalizeDatabaseUrl } from "../src/lib/db-url";

const EXECUTE = process.argv.includes("--execute");

async function main() {
  const adapter = new PrismaPg({
    connectionString: normalizeDatabaseUrl(process.env.DATABASE_URL!),
  });
  const prisma = new PrismaClient({ adapter });

  const logs = await prisma.logistica.findMany({
    where: {
      OR: [
        { nombre: { startsWith: "tn-preflight-" } },
        { slug: { startsWith: "tn-preflight-" } },
      ],
    },
    select: {
      id: true,
      slug: true,
      nombre: true,
      clientes: {
        select: {
          id: true,
          nombre: true,
          integraciones: {
            select: { id: true, storeId: true, storeName: true },
          },
          _count: { select: { envios: true } },
        },
      },
    },
  });

  const logisticaIds = logs.map((l) => l.id);
  const clienteIds = logs.flatMap((l) => l.clientes.map((c) => c.id));
  const integracionIds = logs.flatMap((l) =>
    l.clientes.flatMap((c) => c.integraciones.map((i) => i.id)),
  );

  const webhookCount =
    logisticaIds.length === 0
      ? 0
      : await prisma.integracionWebhookEvent.count({
          where: { logisticaId: { in: logisticaIds } },
        });

  const envioCount =
    clienteIds.length === 0
      ? 0
      : await prisma.envio.count({ where: { clienteId: { in: clienteIds } } });

  console.log(
    JSON.stringify(
      {
        mode: EXECUTE ? "EXECUTE" : "DRY_RUN",
        matches: {
          logisticas: logs.length,
          clientes: clienteIds.length,
          integraciones: integracionIds.length,
          envios: envioCount,
          webhook_events: webhookCount,
        },
        targets: logs.map((l) => ({
          logisticaId: l.id,
          slug: l.slug,
          nombre: l.nombre,
          clientes: l.clientes.map((c) => ({
            id: c.id,
            nombre: c.nombre,
            envios: c._count.envios,
            integraciones: c.integraciones.map((i) => ({
              id: i.id,
              storeId: i.storeId,
            })),
          })),
        })),
      },
      null,
      2,
    ),
  );

  if (!EXECUTE) {
    console.log(
      "Dry-run only. Para borrar: npx tsx scripts/tn-preflight-cleanup.ts --execute",
    );
    await prisma.$disconnect();
    return;
  }

  if (logisticaIds.length === 0) {
    console.log("Nada que borrar.");
    await prisma.$disconnect();
    return;
  }

  await prisma.$transaction(async (tx) => {
    await tx.integracionWebhookEvent.deleteMany({
      where: { logisticaId: { in: logisticaIds } },
    });
    await tx.envio.deleteMany({ where: { clienteId: { in: clienteIds } } });
    await tx.integracion.deleteMany({
      where: { id: { in: integracionIds } },
    });
    await tx.cliente.deleteMany({ where: { id: { in: clienteIds } } });
    await tx.logistica.deleteMany({ where: { id: { in: logisticaIds } } });
  });

  console.log("Cleanup ejecutado solo sobre IDs tn-preflight-* listados.");
  await prisma.$disconnect();
}

main().catch((e) => {
  console.error(String(e).slice(0, 300));
  process.exit(1);
});
