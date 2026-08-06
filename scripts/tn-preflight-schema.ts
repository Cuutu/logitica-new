import "dotenv/config";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { normalizeDatabaseUrl } from "../src/lib/db-url";

async function main() {
  const adapter = new PrismaPg({
    connectionString: normalizeDatabaseUrl(process.env.DATABASE_URL!),
  });
  const prisma = new PrismaClient({ adapter });

  const cols = await prisma.$queryRawUnsafe<
    { column_name: string }[]
  >(
    `SELECT column_name FROM information_schema.columns
     WHERE table_schema='public' AND table_name='Envio'
       AND column_name IN (
         'externalFulfillmentId','externalOrderNumber','alertaOperativa',
         'tnOutboundAttempts','tnOutboundNextRetryAt','canceladoMotivo'
       )
     ORDER BY 1`,
  );

  const enums = await prisma.$queryRawUnsafe<{ enumlabel: string }[]>(
    `SELECT e.enumlabel FROM pg_enum e
     JOIN pg_type t ON e.enumtypid=t.oid
     WHERE t.typname='EstadoEnvio' ORDER BY e.enumsortorder`,
  );

  const inbox = await prisma.$queryRawUnsafe<{ tbl: string | null }[]>(
    `SELECT to_regclass('public."IntegracionWebhookEvent"')::text AS tbl`,
  );

  const uniq = await prisma.$queryRawUnsafe<{ indexname: string }[]>(
    `SELECT indexname FROM pg_indexes
     WHERE schemaname='public' AND tablename='Envio'
       AND indexdef ILIKE '%externalFulfillmentId%'`,
  );

  const integCols = await prisma.$queryRawUnsafe<{ column_name: string }[]>(
    `SELECT column_name FROM information_schema.columns
     WHERE table_schema='public' AND table_name='Integracion'
       AND column_name IN (
         'lastWebhookAt','lastOutboundAt','suspendedAt','uninstalledAt',
         'reconcileLockedAt'
       )
     ORDER BY 1`,
  );

  console.log(
    JSON.stringify(
      {
        envio_cols: cols.map((c) => c.column_name),
        estado_envio: enums.map((e) => e.enumlabel),
        inbox_table: inbox[0]?.tbl ?? null,
        unique_indexes: uniq.map((u) => u.indexname),
        integracion_cols: integCols.map((c) => c.column_name),
      },
      null,
      2,
    ),
  );

  await prisma.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
